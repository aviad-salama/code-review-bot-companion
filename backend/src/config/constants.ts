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

export const CHAT_ROLE = {
  USER: 'user',
  ASSISTANT: 'assistant',
} as const;

export type ChatRole = (typeof CHAT_ROLE)[keyof typeof CHAT_ROLE];

export const DEBATE_OUTCOME = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  CONSENSUS_UPDATED: 'consensus_updated',
  CONSENSUS_KEPT: 'consensus_kept',
  TURN_LIMIT_REACHED: 'turn_limit_reached',
  REVIEWER_OVERRIDDEN: 'reviewer_overridden',
} as const;

export type DebateOutcome = (typeof DEBATE_OUTCOME)[keyof typeof DEBATE_OUTCOME];

export const SKIP_REASON = {
  TOKEN_BUDGET_EXCEEDED: 'token_budget_exceeded',
} as const;

export type SkipReason = (typeof SKIP_REASON)[keyof typeof SKIP_REASON];

export const FILTER_REASON = {
  IGNORED_DIRECTORY: 'ignored_directory',
  UNSUPPORTED_EXTENSION: 'unsupported_extension',
  STYLESHEET: 'stylesheet',
  FILE_TOO_LARGE: 'file_too_large',
  EMPTY_FILE: 'empty_file',
  LOCKFILE: 'lockfile',
  MINIFIED_OR_GENERATED: 'minified_or_generated',
  UI_LIBRARY_BOILERPLATE: 'ui_library_boilerplate',
  TOOLING_CONFIG: 'tooling_config',
  UPLOAD_COUNT_LIMIT: 'upload_count_limit',
  MANUALLY_EXCLUDED: 'manually_excluded',
} as const;

export type FilterReason = (typeof FILTER_REASON)[keyof typeof FILTER_REASON];

export const PROGRESS_STATUS = {
  INFO: 'info',
  SUCCESS: 'success',
  WARNING: 'warning',
  ERROR: 'error',
} as const;

export type ProgressStatus = (typeof PROGRESS_STATUS)[keyof typeof PROGRESS_STATUS];

export const MAX_DEBATE_TURNS = 5;