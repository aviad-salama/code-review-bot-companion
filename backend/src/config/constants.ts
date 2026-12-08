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

export const CRITERION_ID = {
  IMPLEMENTATION: 'implementation',
  BUGS_AND_ERRORS: 'bugs_and_errors',
  SECURITY: 'security',
  ERROR_HANDLING: 'error_handling',
  EFFICIENCY: 'efficiency',
  PERFORMANCE: 'performance',
  MODULARITY: 'modularity',
  TESTING: 'testing',
  READABILITY: 'readability',
  SIMPLICITY: 'simplicity',
  DOCUMENTATION: 'documentation',
  USABILITY: 'usability',
  ETHICS_AND_TRANSPARENCY: 'ethics_and_transparency',
} as const;

export type CriterionId = (typeof CRITERION_ID)[keyof typeof CRITERION_ID];
