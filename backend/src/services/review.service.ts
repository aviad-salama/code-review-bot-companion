import { randomUUID } from 'node:crypto';
import {
  CHAT_ROLE,
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  MAX_DEBATE_TURNS,
} from '../config/index.js';
import type { CriterionStatus } from '../config/index.js';
import {
  calculateOverallScore,
  clampScore,
  preprocessCodebase,
  runCodeInspection,
  runCriterionDebate,
} from '../agents/index.js';
import type {
  ChatMessage,
  CriterionDiscussion,
  CriterionEvaluation,
  FilteredOutFile,
  NumberedSourceFile,
  RawSourceFile,
  SkippedSourceFile,
} from '../agents/index.js';

/** Application error carrying an explicit HTTP status code for controllers. */
export class ServiceError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'ServiceError';
  }
}

export interface ReviewSession {
  id: string;
  projectName: string;
  modelUsed: string;
  analyzedFilesCount: number;
  analyzedFilePaths: string[];
  skippedFiles: SkippedSourceFile[];
  filteredOutFiles: FilteredOutFile[];
  initialOverallScore: number;
  overallScore: number;
  evaluations: CriterionEvaluation[];
  discussions: Record<string, CriterionDiscussion>;
  createdAt: string;
}

export interface CriterionOverrideInput {
  status: CriterionStatus;
  score: number | null;
  summary?: string | undefined;
  note?: string | undefined;
}

interface StoredReviewRecord {
  session: ReviewSession;
  sourceFiles: NumberedSourceFile[];
}

const sessionsStore = new Map<string, StoredReviewRecord>();

function createInitialDiscussions(
  evaluations: CriterionEvaluation[],
): Record<string, CriterionDiscussion> {
  const discussions: Record<string, CriterionDiscussion> = {};

  for (const evaluation of evaluations) {
    discussions[evaluation.criterionId] = {
      criterionId: evaluation.criterionId,
      messages: [],
      exchangeCount: 0,
      maxExchanges: MAX_DEBATE_TURNS,
      outcome: DEBATE_OUTCOME.OPEN,
      isLocked: false,
      overrideNote: null,
    };
  }

  return discussions;
}

function mergeFilteredFiles(
  clientFiltered: FilteredOutFile[],
  serverFiltered: FilteredOutFile[],
): FilteredOutFile[] {
  const merged: FilteredOutFile[] = [];
  const seenPaths = new Set<string>();

  for (const item of clientFiltered) {
    if (!seenPaths.has(item.path)) {
      seenPaths.add(item.path);
      merged.push(item);
    }
  }

  for (const item of serverFiltered) {
    if (!seenPaths.has(item.path)) {
      seenPaths.add(item.path);
      merged.push(item);
    }
  }

  return merged;
}

function getStoredRecordOrThrow(reviewId: string): StoredReviewRecord {
  const record = sessionsStore.get(reviewId);
  if (!record) {
    throw new ServiceError(404, 'Review session not found.');
  }
  return record;
}

function findCriterionIndexOrThrow(
  evaluations: CriterionEvaluation[],
  criterionId: string,
): number {
  const index = evaluations.findIndex((item) => item.criterionId === criterionId);
  if (index === -1) {
    throw new ServiceError(404, `Criterion "${criterionId}" was not found in this review.`);
  }
  return index;
}

/** Runs the initial 13-criteria inspection and stores the session and numbered code in memory. */
export async function createReviewSession(
  projectName: string,
  rawFiles: RawSourceFile[],
  clientFilteredOutFiles: FilteredOutFile[] = [],
): Promise<ReviewSession> {
  const {
    includedFiles,
    skippedFiles,
    filteredOutFiles: serverFilteredOutFiles,
  } = preprocessCodebase(rawFiles);

  if (includedFiles.length === 0) {
    throw new ServiceError(400, 'No supported source code files found in the uploaded folder.');
  }

  const inspection = await runCodeInspection(includedFiles);
  const overallScore = calculateOverallScore(inspection.evaluations);
  const mergedFilteredOut = mergeFilteredFiles(clientFilteredOutFiles, serverFilteredOutFiles);

  const session: ReviewSession = {
    id: randomUUID(),
    projectName,
    modelUsed: inspection.modelUsed,
    analyzedFilesCount: includedFiles.length,
    analyzedFilePaths: includedFiles.map((f) => f.path),
    skippedFiles,
    filteredOutFiles: mergedFilteredOut,
    initialOverallScore: overallScore,
    overallScore,
    evaluations: inspection.evaluations,
    discussions: createInitialDiscussions(inspection.evaluations),
    createdAt: new Date().toISOString(),
  };

  sessionsStore.set(session.id, {
    session,
    sourceFiles: includedFiles,
  });

  return session;
}

/** Retrieves a review session by ID, returning undefined if it does not exist. */
export function getReviewSessionById(id: string): ReviewSession | undefined {
  const record = sessionsStore.get(id);
  if (!record) {
    return undefined;
  }
  return record.session;
}

/**
 * Processes a reviewer chat message for a single criterion, enforces turn limits,
 * and recalculates the overall score if consensus updates the evaluation.
 */
export async function sendCriterionChatMessage(
  reviewId: string,
  criterionId: string,
  userMessageText: string,
): Promise<ReviewSession> {
  const record = getStoredRecordOrThrow(reviewId);
  const criterionIndex = findCriterionIndexOrThrow(record.session.evaluations, criterionId);
  const evaluation = record.session.evaluations[criterionIndex];
  const discussion = record.session.discussions[criterionId];

  if (!evaluation || !discussion) {
    throw new ServiceError(404, `Criterion "${criterionId}" discussion state is missing.`);
  }

  if (discussion.isLocked) {
    throw new ServiceError(
      400,
      'This discussion is locked. Use Override Verdict to adjust the final decision.',
    );
  }

  if (discussion.exchangeCount >= discussion.maxExchanges) {
    throw new ServiceError(
      400,
      'Maximum debate turn limit reached. Please accept or override the verdict.',
    );
  }

  const nextExchangeNumber = discussion.exchangeCount + 1;
  const debateResult = await runCriterionDebate({
    evaluation,
    sourceFiles: record.sourceFiles,
    history: discussion.messages,
    userMessage: userMessageText,
    nextExchangeNumber,
  });

  const userMessage: ChatMessage = {
    id: randomUUID(),
    role: CHAT_ROLE.USER,
    content: userMessageText,
    createdAt: new Date().toISOString(),
  };

  const assistantMessage: ChatMessage = {
    id: randomUUID(),
    role: CHAT_ROLE.ASSISTANT,
    content: debateResult.reply,
    createdAt: new Date().toISOString(),
  };

  const shouldLock = debateResult.outcome === DEBATE_OUTCOME.TURN_LIMIT_REACHED;

  const updatedDiscussion: CriterionDiscussion = {
    ...discussion,
    messages: [...discussion.messages, userMessage, assistantMessage],
    exchangeCount: nextExchangeNumber,
    outcome: debateResult.outcome,
    isLocked: shouldLock,
  };

  const updatedEvaluations = [...record.session.evaluations];
  if (debateResult.updatedEvaluation) {
    updatedEvaluations[criterionIndex] = debateResult.updatedEvaluation;
  }

  const updatedScore = calculateOverallScore(updatedEvaluations);
  const updatedSession: ReviewSession = {
    ...record.session,
    overallScore: updatedScore,
    evaluations: updatedEvaluations,
    discussions: {
      ...record.session.discussions,
      [criterionId]: updatedDiscussion,
    },
  };

  sessionsStore.set(reviewId, {
    session: updatedSession,
    sourceFiles: record.sourceFiles,
  });

  return updatedSession;
}

/** Locks the discussion while keeping the bot's current evaluation unchanged. */
export function acceptBotCriterionVerdict(
  reviewId: string,
  criterionId: string,
): ReviewSession {
  const record = getStoredRecordOrThrow(reviewId);
  findCriterionIndexOrThrow(record.session.evaluations, criterionId);
  const discussion = record.session.discussions[criterionId];

  if (!discussion) {
    throw new ServiceError(404, `Criterion "${criterionId}" discussion state is missing.`);
  }

  const updatedDiscussion: CriterionDiscussion = {
    ...discussion,
    outcome: DEBATE_OUTCOME.CONSENSUS_KEPT,
    isLocked: true,
  };

  const updatedSession: ReviewSession = {
    ...record.session,
    discussions: {
      ...record.session.discussions,
      [criterionId]: updatedDiscussion,
    },
  };

  sessionsStore.set(reviewId, {
    session: updatedSession,
    sourceFiles: record.sourceFiles,
  });

  return updatedSession;
}

/**
 * Lets the human reviewer stop a discussion at any time, lock in their own
 * criterion verdict, and immediately recalculate the overall quality score.
 */
export function overrideCriterionDecision(
  reviewId: string,
  criterionId: string,
  input: CriterionOverrideInput,
): ReviewSession {
  const record = getStoredRecordOrThrow(reviewId);
  const criterionIndex = findCriterionIndexOrThrow(record.session.evaluations, criterionId);
  const evaluation = record.session.evaluations[criterionIndex];
  const discussion = record.session.discussions[criterionId];

  if (!evaluation || !discussion) {
    throw new ServiceError(404, `Criterion "${criterionId}" discussion state is missing.`);
  }

  let nextScore: number | null = clampScore(input.score);
  let nextFindings = evaluation.findings;

  if (input.status === CRITERION_STATUS.NOT_APPLICABLE) {
    nextScore = null;
    nextFindings = [];
  } else if (input.status === CRITERION_STATUS.PASSED) {
    nextFindings = [];
    if (nextScore === null) {
      nextScore = 10;
    }
  } else if (nextScore === null) {
    nextScore = evaluation.score;
    if (nextScore === null) {
      nextScore = 7;
    }
  }

  let nextSummary = evaluation.summary;
  if (input.summary && input.summary.trim().length > 0) {
    nextSummary = input.summary.trim();
  }

  let overrideNote: string | null = null;
  if (input.note && input.note.trim().length > 0) {
    overrideNote = input.note.trim();
  }

  const updatedEvaluation: CriterionEvaluation = {
    ...evaluation,
    status: input.status,
    score: nextScore,
    summary: nextSummary,
    findings: nextFindings,
  };

  const updatedEvaluations = [...record.session.evaluations];
  updatedEvaluations[criterionIndex] = updatedEvaluation;

  const updatedDiscussion: CriterionDiscussion = {
    ...discussion,
    outcome: DEBATE_OUTCOME.REVIEWER_OVERRIDDEN,
    isLocked: true,
    overrideNote,
  };

  const updatedScore = calculateOverallScore(updatedEvaluations);
  const updatedSession: ReviewSession = {
    ...record.session,
    overallScore: updatedScore,
    evaluations: updatedEvaluations,
    discussions: {
      ...record.session.discussions,
      [criterionId]: updatedDiscussion,
    },
  };

  sessionsStore.set(reviewId, {
    session: updatedSession,
    sourceFiles: record.sourceFiles,
  });

  return updatedSession;
}