import type { CriterionStatus, FindingSeverity } from '../config';

export type { CriterionStatus, FindingSeverity };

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
