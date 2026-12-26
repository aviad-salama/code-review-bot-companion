import type {
  CriterionDiscussion,
  CriterionEvaluation,
  FilteredOutFile,
  NumberedSourceFile,
  SkippedSourceFile,
} from '../agents/index.js';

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

export interface StoredReviewRecord {
  session: ReviewSession;
  sourceFiles: NumberedSourceFile[];
}

const sessionsStore = new Map<string, StoredReviewRecord>();

/** Persists or updates a review session and its numbered source files in memory. */
export function saveReviewRecord(record: StoredReviewRecord): void {
  sessionsStore.set(record.session.id, record);
}

/** Retrieves a full review record (session + source files) by ID. */
export function findReviewRecordById(reviewId: string): StoredReviewRecord | undefined {
  return sessionsStore.get(reviewId);
}

/** Removes all in-memory review records so automated tests run in full isolation. */
export function clearReviewRecords(): void {
  sessionsStore.clear();
}