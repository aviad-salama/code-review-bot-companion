import type {
  ChatRole,
  CriterionStatus,
  DebateOutcome,
  FilterReason,
  FindingSeverity,
  SkipReason,
} from '../config';

export type {
  ChatRole,
  CriterionStatus,
  DebateOutcome,
  FilterReason,
  FindingSeverity,
  SkipReason,
};

export interface SkippedSourceFile {
  path: string;
  reason: SkipReason;
}

export interface FilteredOutFile {
  path: string;
  reason: FilterReason;
  detail: string;
}

export interface CriterionFinding {
  file: string;
  startLine: number;
  endLine: number;
  severity: FindingSeverity;
  explanation: string;
  suggestion: string;
}

export interface CriterionEvaluation {
  criterionId: string;
  criterionName: string;
  weight: number;
  score: number | null;
  status: CriterionStatus;
  summary: string;
  findings: CriterionFinding[];
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface CriterionDiscussion {
  criterionId: string;
  messages: ChatMessage[];
  exchangeCount: number;
  maxExchanges: number;
  outcome: DebateOutcome;
  isLocked: boolean;
  overrideNote: string | null;
}

export interface CriterionOverridePayload {
  status: CriterionStatus;
  score: number | null;
  summary?: string;
  note?: string;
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