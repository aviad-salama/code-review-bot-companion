import { randomUUID } from 'node:crypto';
import {
  calculateOverallScore,
  preprocessCodebase,
  runCodeInspection,
} from '../agents/index.js';
import type { CriterionEvaluation, RawSourceFile } from '../agents/index.js';

export interface ReviewSession {
  id: string;
  projectName: string;
  modelUsed: string;
  analyzedFilesCount: number;
  analyzedFilePaths: string[];
  overallScore: number;
  evaluations: CriterionEvaluation[];
  createdAt: string;
}

const sessionsStore = new Map<string, ReviewSession>();

export async function createReviewSession(
  projectName: string,
  rawFiles: RawSourceFile[],
): Promise<ReviewSession> {
  const preprocessed = preprocessCodebase(rawFiles);

  if (preprocessed.length === 0) {
    throw new Error('No supported source code files found in the uploaded folder.');
  }

  const inspection = await runCodeInspection(preprocessed);
  const overallScore = calculateOverallScore(inspection.evaluations);

  const session: ReviewSession = {
    id: randomUUID(),
    projectName,
    modelUsed: inspection.modelUsed,
    analyzedFilesCount: preprocessed.length,
    analyzedFilePaths: preprocessed.map((f) => f.path),
    overallScore,
    evaluations: inspection.evaluations,
    createdAt: new Date().toISOString(),
  };

  sessionsStore.set(session.id, session);
  return session;
}

export function getReviewSessionById(id: string): ReviewSession | undefined {
  return sessionsStore.get(id);
}
