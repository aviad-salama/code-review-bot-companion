export { preprocessCodebase } from './preprocessor.js';
export type { NumberedSourceFile, RawSourceFile } from './preprocessor.js';

export { runCodeInspection } from './inspector.js';
export type {
  CriterionEvaluation,
  CriterionFinding,
  FindingSeverity,
} from './inspector.js';

export { calculateOverallScore } from './scorer.js';
