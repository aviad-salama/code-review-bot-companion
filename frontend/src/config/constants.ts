/** Shared domain constants used instead of hardcoded magic strings. */
export const CRITERION_STATUS = {
  NEEDS_FIX: 'needs_fix',
  PASSED: 'passed',
  NOT_APPLICABLE: 'not_applicable',
} as const;

export type CriterionStatus = (typeof CRITERION_STATUS)[keyof typeof CRITERION_STATUS];

export const FINDING_SEVERITY = {
  MINOR: 'minor',
  MAJOR: 'major',
  CRITICAL: 'critical',
} as const;

export type FindingSeverity = (typeof FINDING_SEVERITY)[keyof typeof FINDING_SEVERITY];
