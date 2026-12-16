export { preprocessCodebase } from './ingestion/index.js';
export type {
  FilteredOutFile,
  NumberedSourceFile,
  PreprocessResult,
  RawSourceFile,
  SkippedSourceFile,
} from './ingestion/index.js';

export {
  clampScore,
  runCodeInspection,
  sanitizeFindings,
} from './inspection/index.js';
export type {
  CriterionEvaluation,
  CriterionFinding,
  InspectionOutput,
} from './inspection/index.js';

export { runCriterionDebate } from './debate/index.js';
export type {
  ChatMessage,
  CriterionDiscussion,
  DebateInput,
  DebateResult,
} from './debate/index.js';

export { generateStructuredJson } from './geminiClient.js';
export type {
  StructuredGenerationOptions,
  StructuredGenerationResult,
} from './geminiClient.js';

export { createProgressEvent } from './progress.js';
export type { AnalysisProgressEvent, ProgressCallback } from './progress.js';

export { calculateOverallScore } from './scorer.js';