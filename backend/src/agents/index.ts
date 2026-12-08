export { preprocessCodebase } from './ingestion/index.js';
export type { NumberedSourceFile, RawSourceFile } from './ingestion/index.js';

export { runCodeInspection } from './inspection/index.js';
export type {
  CriterionEvaluation,
  CriterionFinding,
  InspectionOutput,
} from './inspection/index.js';

export { generateStructuredJson } from './geminiClient.js';
export type {
  StructuredGenerationOptions,
  StructuredGenerationResult,
} from './geminiClient.js';

export { calculateOverallScore } from './scorer.js';
