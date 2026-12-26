import { describe, expect, it } from 'vitest';
import { CRITERION_ID, CRITERION_STATUS } from '../../../src/config/index.js';
import { calculateOverallScore } from '../../../src/agents/scorer.js';
import {
  createAllCriterionEvaluations,
  createCriterionEvaluation,
} from '../../fixtures/reviewFixtures.js';

describe('calculateOverallScore', () => {
  it('returns 100 when all 13 criteria pass with a score of 10', () => {
    const evaluations = createAllCriterionEvaluations();

    expect(calculateOverallScore(evaluations)).toBe(100);
  });

  it('computes the exact weighted 0-100 score across mixed criterion scores', () => {
    // Three top-weight criteria (12% each) drop to 5/10 while the remaining 64% stay at 10/10:
    // (36 * 5 + 64 * 10) / 100 * 10 = 82.0.
    const evaluations = createAllCriterionEvaluations({
      [CRITERION_ID.IMPLEMENTATION]: { score: 5, status: CRITERION_STATUS.NEEDS_FIX },
      [CRITERION_ID.BUGS_AND_ERRORS]: { score: 5, status: CRITERION_STATUS.NEEDS_FIX },
      [CRITERION_ID.SECURITY]: { score: 5, status: CRITERION_STATUS.NEEDS_FIX },
    });

    expect(calculateOverallScore(evaluations)).toBe(82);
  });

  it('normalizes remaining weights when criteria are marked not_applicable', () => {
    // Only two active criteria remain: weight 12 with score 8, and weight 8 with score 6.
    // Normalized score = 10 * (12 * 8 + 8 * 6) / 20 = 72.0.
    const evaluations = [
      createCriterionEvaluation(CRITERION_ID.SECURITY, {
        score: 8,
        status: CRITERION_STATUS.NEEDS_FIX,
      }),
      createCriterionEvaluation(CRITERION_ID.MODULARITY, {
        score: 6,
        status: CRITERION_STATUS.NEEDS_FIX,
      }),
      createCriterionEvaluation(CRITERION_ID.ETHICS_AND_TRANSPARENCY, {
        score: null,
        status: CRITERION_STATUS.NOT_APPLICABLE,
      }),
    ];

    expect(calculateOverallScore(evaluations)).toBe(72);
  });

  it('ignores criteria with null score even if status is not not_applicable', () => {
    const evaluations = [
      createCriterionEvaluation(CRITERION_ID.IMPLEMENTATION, {
        score: 7.5,
        status: CRITERION_STATUS.NEEDS_FIX,
      }),
      createCriterionEvaluation(CRITERION_ID.USABILITY, {
        score: null,
        status: CRITERION_STATUS.PASSED,
      }),
    ];

    expect(calculateOverallScore(evaluations)).toBe(75);
  });

  it('returns 100 as a safe fallback when all criteria are not_applicable or empty', () => {
    const allNotApplicable = createAllCriterionEvaluations({
      [CRITERION_ID.IMPLEMENTATION]: { score: null, status: CRITERION_STATUS.NOT_APPLICABLE },
    }).map((item) => ({
      ...item,
      score: null,
      status: CRITERION_STATUS.NOT_APPLICABLE,
    }));

    expect(calculateOverallScore(allNotApplicable)).toBe(100);
    expect(calculateOverallScore([])).toBe(100);
  });

  it('rounds repeating fractional scores to one decimal place', () => {
    // Weight 12 (score 7) + weight 6 (score 10) => 10 * (84 + 60) / 18 = 80.0
    // Weight 12 (score 7) + weight 4 (score 8) => 10 * (84 + 32) / 16 = 72.5
    // Weight 8 (score 7) + weight 4 (score 8) => 10 * (56 + 32) / 12 = 73.333... -> 73.3
    const evaluations = [
      createCriterionEvaluation(CRITERION_ID.TESTING, {
        score: 7,
        status: CRITERION_STATUS.NEEDS_FIX,
      }),
      createCriterionEvaluation(CRITERION_ID.DOCUMENTATION, {
        score: 8,
        status: CRITERION_STATUS.NEEDS_FIX,
      }),
    ];

    expect(calculateOverallScore(evaluations)).toBe(73.3);
  });
});
