import { describe, expect, it } from 'vitest';
import {
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  FINDING_SEVERITY,
} from '../config';
import {
  formatCriterionScore,
  formatCriterionStatusLabel,
  formatDebateOutcomeLabel,
  formatLineRange,
  formatScoreDelta,
  getFindingKey,
  getOutcomeBadgeClass,
  getScoreColorClass,
  getSeverityBadgeClass,
  getStatusBadgeClass,
} from './reviewPresentation';

describe('reviewPresentation helpers', () => {
  it('formats criterion statuses and debate outcomes into readable labels', () => {
    expect(formatCriterionStatusLabel(CRITERION_STATUS.NEEDS_FIX)).toBe('Needs Fix');
    expect(formatCriterionStatusLabel(CRITERION_STATUS.NOT_APPLICABLE)).toBe('Not Applicable');
    expect(formatCriterionStatusLabel(CRITERION_STATUS.PASSED)).toBe('No Changes Needed');

    expect(formatDebateOutcomeLabel(DEBATE_OUTCOME.CONSENSUS_UPDATED)).toBe('Consensus Updated');
    expect(formatDebateOutcomeLabel(DEBATE_OUTCOME.CONSENSUS_KEPT)).toBe('Agreed with Bot');
    expect(formatDebateOutcomeLabel(DEBATE_OUTCOME.TURN_LIMIT_REACHED)).toBe('Turn Limit Reached');
    expect(formatDebateOutcomeLabel(DEBATE_OUTCOME.REVIEWER_OVERRIDDEN)).toBe(
      'Overridden by Reviewer',
    );
    expect(formatDebateOutcomeLabel(DEBATE_OUTCOME.IN_PROGRESS)).toBe('Discussion Active');
    expect(formatDebateOutcomeLabel(DEBATE_OUTCOME.OPEN)).toBe('Bot Initial Verdict');
  });

  it('formats scores, score deltas, line ranges, and stable finding keys', () => {
    expect(formatCriterionScore(null)).toBe('N/A');
    expect(formatCriterionScore(8.5)).toBe('8.5 / 10');

    expect(formatScoreDelta(80, 84.5)).toBe('+4.5');
    expect(formatScoreDelta(85, 81.2)).toBe('-3.8');
    expect(formatScoreDelta(90, 90)).toBe('0');

    expect(formatLineRange(10, 10)).toBe('Line 10');
    expect(formatLineRange(10, 24)).toBe('Lines 10–24');

    const key = getFindingKey({
      file: 'src/app.ts',
      startLine: 1,
      endLine: 5,
      severity: FINDING_SEVERITY.CRITICAL,
      explanation: 'Hardcoded database password exposed in source.',
      suggestion: 'Use env var.',
    });
    expect(key).toBe('src/app.ts-1-5-critical-Hardcoded database p');
  });

  it('returns expected Tailwind color classes for severities, statuses, outcomes, and scores', () => {
    expect(getSeverityBadgeClass(FINDING_SEVERITY.CRITICAL)).toContain('text-red-400');
    expect(getSeverityBadgeClass(FINDING_SEVERITY.MAJOR)).toContain('text-amber-400');
    expect(getSeverityBadgeClass(FINDING_SEVERITY.MINOR)).toContain('text-sky-400');

    expect(getStatusBadgeClass(CRITERION_STATUS.NEEDS_FIX)).toContain('text-amber-400');
    expect(getStatusBadgeClass(CRITERION_STATUS.NOT_APPLICABLE)).toContain('text-slate-400');
    expect(getStatusBadgeClass(CRITERION_STATUS.PASSED)).toContain('text-emerald-400');

    expect(getOutcomeBadgeClass(DEBATE_OUTCOME.REVIEWER_OVERRIDDEN)).toContain('text-amber-300');
    expect(getOutcomeBadgeClass(DEBATE_OUTCOME.CONSENSUS_UPDATED)).toContain('text-indigo-300');
    expect(getOutcomeBadgeClass(DEBATE_OUTCOME.CONSENSUS_KEPT)).toContain('text-emerald-300');
    expect(getOutcomeBadgeClass(DEBATE_OUTCOME.OPEN)).toContain('text-slate-400');

    expect(getScoreColorClass(59.9)).toBe('text-red-400');
    expect(getScoreColorClass(60)).toBe('text-amber-400');
    expect(getScoreColorClass(80)).toBe('text-emerald-400');
  });
});
