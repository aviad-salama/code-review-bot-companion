import { CRITERION_STATUS } from '../config/index.js';
import type { CriterionEvaluation } from './inspection/index.js';

/**
 * Computes the weighted 0-100 codebase quality score, automatically normalizing
 * weights when one or more criteria are marked as not applicable.
 */
export function calculateOverallScore(evaluations: CriterionEvaluation[]): number {
  let weightedSum = 0;
  let activeWeightTotal = 0;

  for (const item of evaluations) {
    if (item.status !== CRITERION_STATUS.NOT_APPLICABLE && item.score !== null) {
      weightedSum += item.weight * item.score;
      activeWeightTotal += item.weight;
    }
  }

  if (activeWeightTotal === 0) {
    return 100;
  }

  const normalized = (10 * weightedSum) / activeWeightTotal;
  return Math.round(normalized * 10) / 10;
}
