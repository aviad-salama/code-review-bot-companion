import { randomUUID } from 'node:crypto';
import {
  CHAT_ROLE,
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  MAX_DEBATE_TURNS,
  PROGRESS_STATUS,
} from '../config/index.js';
import type { CriterionStatus } from '../config/index.js';
import {
  calculateOverallScore,
  clampScore,
  createProgressEvent,
  preprocessCodebase,
  runCodeInspection,
  runCriterionDebate,
} from '../agents/index.js';
import type {
  ChatMessage,
  CriterionDiscussion,
  CriterionEvaluation,
  FilteredOutFile,
  ProgressCallback,
  RawSourceFile,
} from '../agents/index.js';
import { ServiceError } from '../errors/index.js';
import { findReviewRecordById, saveReviewRecord } from '../repositories/index.js';
import type { ReviewSession, StoredReviewRecord } from '../repositories/index.js';

export interface CreateReviewOptions {
  clientFilteredOutFiles?: FilteredOutFile[];
  forceIncludePaths?: Set<string>;
  onProgress?: ProgressCallback;
  abortSignal?: AbortSignal;
}

export interface CriterionOverrideInput {
  status: CriterionStatus;
  score: number | null;
  summary?: string | undefined;
  note?: string | undefined;
}

interface CriterionContext {
  record: StoredReviewRecord;
  criterionIndex: number;
  evaluation: CriterionEvaluation;
  discussion: CriterionDiscussion;
}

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

  for (const item of [...clientFiltered, ...serverFiltered]) {
    if (!seenPaths.has(item.path)) {
      seenPaths.add(item.path);
      merged.push(item);
    }
  }

  return merged;
}

function resolveCriterionContext(reviewId: string, criterionId: string): CriterionContext {
  const record = findReviewRecordById(reviewId);
  if (!record) {
    throw new ServiceError(404, 'Review session not found.');
  }

  const criterionIndex = record.session.evaluations.findIndex(
    (item) => item.criterionId === criterionId,
  );
  if (criterionIndex === -1) {
    throw new ServiceError(404, `Criterion "${criterionId}" was not found in this review.`);
  }

  const evaluation = record.session.evaluations[criterionIndex];
  const discussion = record.session.discussions[criterionId];
  if (!evaluation || !discussion) {
    throw new ServiceError(404, `Criterion "${criterionId}" discussion state is missing.`);
  }

  return {
    record,
    criterionIndex,
    evaluation,
    discussion,
  };
}

function resolveOverrideScore(
  status: CriterionStatus,
  requestedScore: number | null,
  currentScore: number | null,
): number | null {
  if (status === CRITERION_STATUS.NOT_APPLICABLE) {
    return null;
  }

  const clamped = clampScore(requestedScore);
  if (clamped !== null) {
    return clamped;
  }

  if (status === CRITERION_STATUS.PASSED) {
    return 10;
  }

  if (currentScore !== null) {
    return currentScore;
  }

  return 7;
}

function notifyProgress(
  onProgress: ProgressCallback | undefined,
  message: string,
  status: (typeof PROGRESS_STATUS)[keyof typeof PROGRESS_STATUS],
): void {
  if (onProgress) {
    onProgress(createProgressEvent(message, status));
  }
}

/** Runs the initial 13-criteria inspection and stores the session and numbered code. */
export async function createReviewSession(
  projectName: string,
  rawFiles: RawSourceFile[],
  options: CreateReviewOptions = {},
): Promise<ReviewSession> {
  const clientFilteredOutFiles = options.clientFilteredOutFiles ?? [];
  const { forceIncludePaths, onProgress, abortSignal } = options;

  notifyProgress(
    onProgress,
    `Preprocessing ${rawFiles.length} uploaded files and attaching line numbers...`,
    PROGRESS_STATUS.INFO,
  );

  const {
    includedFiles,
    skippedFiles,
    filteredOutFiles: serverFilteredOutFiles,
  } = preprocessCodebase(rawFiles, forceIncludePaths);

  if (includedFiles.length === 0) {
    throw new ServiceError(400, 'No supported source code files found in the uploaded folder.');
  }

  let budgetNote = '';
  if (skippedFiles.length > 0) {
    budgetNote = ` (${skippedFiles.length} skipped by token budget)`;
  }

  notifyProgress(
    onProgress,
    `Prepared ${includedFiles.length} files for 13-criteria inspection${budgetNote}.`,
    PROGRESS_STATUS.SUCCESS,
  );

  const inspection = await runCodeInspection(includedFiles, onProgress, abortSignal);

  notifyProgress(
    onProgress,
    'Calculating weighted quality score and saving review session...',
    PROGRESS_STATUS.INFO,
  );

  const overallScore = calculateOverallScore(inspection.evaluations);

  const session: ReviewSession = {
    id: randomUUID(),
    projectName,
    modelUsed: inspection.modelUsed,
    analyzedFilesCount: includedFiles.length,
    analyzedFilePaths: includedFiles.map((f) => f.path),
    skippedFiles,
    filteredOutFiles: mergeFilteredFiles(clientFilteredOutFiles, serverFilteredOutFiles),
    initialOverallScore: overallScore,
    overallScore,
    evaluations: inspection.evaluations,
    discussions: createInitialDiscussions(inspection.evaluations),
    createdAt: new Date().toISOString(),
  };

  saveReviewRecord({ session, sourceFiles: includedFiles });
  return session;
}

/** Retrieves a review session by ID, returning undefined if it does not exist. */
export function getReviewSessionById(id: string): ReviewSession | undefined {
  const record = findReviewRecordById(id);
  if (!record) {
    return undefined;
  }
  return record.session;
}

/** Processes one chat turn for a criterion and updates the weighted score on consensus. */
export async function sendCriterionChatMessage(
  reviewId: string,
  criterionId: string,
  userMessageText: string,
): Promise<ReviewSession> {
  const {
    record,
    criterionIndex,
    evaluation,
    discussion,
  } = resolveCriterionContext(reviewId, criterionId);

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

  const updatedDiscussion: CriterionDiscussion = {
    ...discussion,
    messages: [...discussion.messages, userMessage, assistantMessage],
    exchangeCount: nextExchangeNumber,
    outcome: debateResult.outcome,
    isLocked: debateResult.outcome === DEBATE_OUTCOME.TURN_LIMIT_REACHED,
  };

  const updatedEvaluations = [...record.session.evaluations];
  if (debateResult.updatedEvaluation) {
    updatedEvaluations[criterionIndex] = debateResult.updatedEvaluation;
  }

  const updatedSession: ReviewSession = {
    ...record.session,
    overallScore: calculateOverallScore(updatedEvaluations),
    evaluations: updatedEvaluations,
    discussions: {
      ...record.session.discussions,
      [criterionId]: updatedDiscussion,
    },
  };

  saveReviewRecord({ session: updatedSession, sourceFiles: record.sourceFiles });
  return updatedSession;
}

/** Locks the discussion while keeping the bot's current evaluation unchanged. */
export function acceptBotCriterionVerdict(
  reviewId: string,
  criterionId: string,
): ReviewSession {
  const { record, discussion } = resolveCriterionContext(reviewId, criterionId);

  const updatedSession: ReviewSession = {
    ...record.session,
    discussions: {
      ...record.session.discussions,
      [criterionId]: {
        ...discussion,
        outcome: DEBATE_OUTCOME.CONSENSUS_KEPT,
        isLocked: true,
      },
    },
  };

  saveReviewRecord({ session: updatedSession, sourceFiles: record.sourceFiles });
  return updatedSession;
}

/** Applies a manual reviewer decision, locks the discussion, and recalculates the score. */
export function overrideCriterionDecision(
  reviewId: string,
  criterionId: string,
  input: CriterionOverrideInput,
): ReviewSession {
  const {
    record,
    criterionIndex,
    evaluation,
    discussion,
  } = resolveCriterionContext(reviewId, criterionId);

  let nextFindings = evaluation.findings;
  if (
    input.status === CRITERION_STATUS.NOT_APPLICABLE
    || input.status === CRITERION_STATUS.PASSED
  ) {
    nextFindings = [];
  }

  let nextSummary = evaluation.summary;
  if (input.summary && input.summary.trim().length > 0) {
    nextSummary = input.summary.trim();
  }

  let overrideNote: string | null = null;
  if (input.note && input.note.trim().length > 0) {
    overrideNote = input.note.trim();
  }

  const updatedEvaluations = [...record.session.evaluations];
  updatedEvaluations[criterionIndex] = {
    ...evaluation,
    status: input.status,
    score: resolveOverrideScore(input.status, input.score, evaluation.score),
    summary: nextSummary,
    findings: nextFindings,
  };

  const updatedSession: ReviewSession = {
    ...record.session,
    overallScore: calculateOverallScore(updatedEvaluations),
    evaluations: updatedEvaluations,
    discussions: {
      ...record.session.discussions,
      [criterionId]: {
        ...discussion,
        outcome: DEBATE_OUTCOME.REVIEWER_OVERRIDDEN,
        isLocked: true,
        overrideNote,
      },
    },
  };

  saveReviewRecord({ session: updatedSession, sourceFiles: record.sourceFiles });
  return updatedSession;
}