import type { CriterionEvaluation } from './inspector.js';

export function calculateOverallScore(evaluations: CriterionEvaluation[]): number {
  let weightedSum = 0;
  let activeWeightTotal = 0;

  for (const item of evaluations) {
    if (item.status !== 'not_applicable' && item.score !== null) {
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
