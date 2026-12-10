import {
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  FINDING_SEVERITY,
} from '../config';
import type {
  CriterionFinding,
  CriterionStatus,
  DebateOutcome,
  FindingSeverity,
} from '../types';

/** Formats a criterion status enum value into a human-readable label. */
export function formatCriterionStatusLabel(status: CriterionStatus): string {
  switch (status) {
    case CRITERION_STATUS.NEEDS_FIX:
      return 'Needs Fix';
    case CRITERION_STATUS.NOT_APPLICABLE:
      return 'Not Applicable';
    default:
      return 'No Changes Needed';
  }
}

/** Formats a discussion outcome enum value into a consistent badge label. */
export function formatDebateOutcomeLabel(outcome: DebateOutcome): string {
  switch (outcome) {
    case DEBATE_OUTCOME.CONSENSUS_UPDATED:
      return 'Consensus Updated';
    case DEBATE_OUTCOME.CONSENSUS_KEPT:
      return 'Accepted Bot Verdict';
    case DEBATE_OUTCOME.TURN_LIMIT_REACHED:
      return 'Turn Limit Reached';
    case DEBATE_OUTCOME.REVIEWER_OVERRIDDEN:
      return 'Overridden by Reviewer';
    case DEBATE_OUTCOME.IN_PROGRESS:
      return 'Discussion Active';
    default:
      return 'Bot Initial Verdict';
  }
}

/** Formats a 0-10 criterion score or returns N/A when not applicable. */
export function formatCriterionScore(score: number | null): string {
  if (score === null) {
    return 'N/A';
  }
  return `${score} / 10`;
}

/** Formats the signed difference between initial and final overall scores. */
export function formatScoreDelta(initialScore: number, finalScore: number): string {
  const diff = Math.round((finalScore - initialScore) * 10) / 10;
  if (diff > 0) {
    return `+${diff}`;
  }
  if (diff < 0) {
    return `${diff}`;
  }
  return '0';
}

/** Formats a finding line span as a single line or inclusive range. */
export function formatLineRange(startLine: number, endLine: number): string {
  if (startLine === endLine) {
    return `Line ${startLine}`;
  }
  return `Lines ${startLine}–${endLine}`;
}

/** Builds a stable React key for a code finding without relying on array indices. */
export function getFindingKey(finding: CriterionFinding): string {
  const snippet = finding.explanation.slice(0, 20);
  return `${finding.file}-${finding.startLine}-${finding.endLine}-${finding.severity}-${snippet}`;
}

/** Returns Tailwind badge classes for a finding severity level. */
export function getSeverityBadgeClass(severity: FindingSeverity): string {
  switch (severity) {
    case FINDING_SEVERITY.CRITICAL:
      return 'bg-red-500/15 text-red-400 border-red-500/30';
    case FINDING_SEVERITY.MAJOR:
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    default:
      return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
  }
}

/** Returns Tailwind badge classes for a criterion status. */
export function getStatusBadgeClass(status: CriterionStatus): string {
  if (status === CRITERION_STATUS.NEEDS_FIX) {
    return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
  }
  if (status === CRITERION_STATUS.NOT_APPLICABLE) {
    return 'bg-slate-800 text-slate-400 border-slate-700';
  }
  return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
}

/** Returns Tailwind badge classes for a criterion discussion outcome. */
export function getOutcomeBadgeClass(outcome: DebateOutcome): string {
  switch (outcome) {
    case DEBATE_OUTCOME.REVIEWER_OVERRIDDEN:
      return 'bg-amber-500/10 text-amber-300 border-amber-500/30';
    case DEBATE_OUTCOME.CONSENSUS_UPDATED:
      return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
    case DEBATE_OUTCOME.CONSENSUS_KEPT:
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    default:
      return 'bg-slate-900 text-slate-400 border-slate-700';
  }
}

/** Returns Tailwind text color class for a 0-100 overall quality score. */
export function getScoreColorClass(score: number): string {
  if (score < 60) {
    return 'text-red-400';
  }
  if (score < 80) {
    return 'text-amber-400';
  }
  return 'text-emerald-400';
}