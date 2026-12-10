import {
  AlertTriangle,
  CheckCircle2,
  FileCode,
  MinusCircle,
} from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../../components/ui/card';
import {
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  FINDING_SEVERITY,
} from '../../../../config';
import type {
  CriterionStatus,
  DebateOutcome,
  FindingSeverity,
  ReviewSession,
} from '../../../../types';
import {
  formatCriterionStatusLabel,
  formatDebateOutcomeLabel,
} from '../../../../utils';

interface SummaryCriteriaBreakdownProps {
  session: ReviewSession;
}

function getSeverityBadgeClass(severity: FindingSeverity): string {
  switch (severity) {
    case FINDING_SEVERITY.CRITICAL:
      return 'bg-red-500/15 text-red-400 border-red-500/30';
    case FINDING_SEVERITY.MAJOR:
      return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    default:
      return 'bg-sky-500/15 text-sky-400 border-sky-500/30';
  }
}

function getStatusBadgeClass(status: CriterionStatus): string {
  if (status === CRITERION_STATUS.NEEDS_FIX) {
    return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
  }
  if (status === CRITERION_STATUS.NOT_APPLICABLE) {
    return 'bg-slate-800 text-slate-400 border-slate-700';
  }
  return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
}

function getOutcomeBadgeClass(outcome: DebateOutcome): string {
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

/** Renders the required-fixes action list and the complete 13-criteria final table. */
export function SummaryCriteriaBreakdown({ session }: SummaryCriteriaBreakdownProps) {
  const actionItems = session.evaluations.filter(
    (item) => item.status === CRITERION_STATUS.NEEDS_FIX,
  );

  return (
    <div className="space-y-6">
      <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
        <CardHeader>
          <CardTitle className="text-lg text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span>Action Items — Required Fixes ({actionItems.length})</span>
          </CardTitle>
          <CardDescription className="text-slate-400">
            Consolidated list of remaining issues to address before re-evaluating the revised code.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {actionItems.length === 0 && (
            <div className="flex items-center gap-2.5 text-sm text-emerald-300 bg-emerald-950/30 border border-emerald-800/50 rounded-lg p-4">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                All 13 criteria passed or were marked not applicable. No code changes are required.
              </span>
            </div>
          )}

          {actionItems.map((evaluation) => {
            const discussion = session.discussions[evaluation.criterionId];
            let scoreLabel = 'N/A';
            if (evaluation.score !== null) {
              scoreLabel = `${evaluation.score} / 10`;
            }

            let outcome: DebateOutcome = DEBATE_OUTCOME.OPEN;
            let overrideNote: string | null = null;
            if (discussion) {
              outcome = discussion.outcome;
              overrideNote = discussion.overrideNote;
            }

            return (
              <div
                key={evaluation.criterionId}
                className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-white">
                      {evaluation.criterionName}
                    </div>
                    <p className="text-xs text-slate-300">{evaluation.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant="outline" className={getOutcomeBadgeClass(outcome)}>
                      {formatDebateOutcomeLabel(outcome)}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="bg-slate-900 text-slate-200 border-slate-700"
                    >
                      {scoreLabel}
                    </Badge>
                  </div>
                </div>

                {overrideNote && (
                  <div
                    dir="auto"
                    className="text-xs text-amber-200/90 bg-amber-950/30 border border-amber-800/50 rounded-md px-3 py-2"
                  >
                    <span className="font-semibold">Reviewer Note: </span>
                    {overrideNote}
                  </div>
                )}

                {evaluation.findings.length === 0 && (
                  <p className="text-xs text-slate-400 italic">
                    Marked as Needs Fix without specific line-level citations.
                  </p>
                )}

                {evaluation.findings.length > 0 && (
                  <div className="space-y-2.5">
                    {evaluation.findings.map((finding) => {
                      let lineRange = `Lines ${finding.startLine}–${finding.endLine}`;
                      if (finding.startLine === finding.endLine) {
                        lineRange = `Line ${finding.startLine}`;
                      }

                      const snippet = finding.explanation.slice(0, 20);
                      const findingKey = `${finding.file}-${finding.startLine}-${finding.endLine}-${finding.severity}-${snippet}`;

                      return (
                        <div
                          key={findingKey}
                          className="rounded-md bg-slate-900/80 border border-slate-800 p-3 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs font-mono text-indigo-300">
                              <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                              <span>{finding.file}</span>
                              <span className="text-slate-500">({lineRange})</span>
                            </div>
                            <Badge
                              variant="outline"
                              className={getSeverityBadgeClass(finding.severity)}
                            >
                              {finding.severity}
                            </Badge>
                          </div>

                          <p className="text-xs text-slate-200">{finding.explanation}</p>
                          <p className="text-xs text-emerald-300/90">
                            <span className="font-semibold">Suggested Fix: </span>
                            {finding.suggestion}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
        <CardHeader>
          <CardTitle className="text-lg text-white">
            Complete 13-Criteria Final Breakdown
          </CardTitle>
          <CardDescription className="text-slate-400">
            Final verdict, weight, score, and discussion resolution for every quality criterion.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-2.5">
          {session.evaluations.map((evaluation, index) => {
            const discussion = session.discussions[evaluation.criterionId];
            let outcome: DebateOutcome = DEBATE_OUTCOME.OPEN;
            let exchangeCount = 0;
            let overrideNote: string | null = null;

            if (discussion) {
              outcome = discussion.outcome;
              exchangeCount = discussion.exchangeCount;
              overrideNote = discussion.overrideNote;
            }

            let scoreLabel = 'N/A';
            if (evaluation.score !== null) {
              scoreLabel = `${evaluation.score} / 10`;
            }

            return (
              <div
                key={evaluation.criterionId}
                className="rounded-lg bg-slate-950/70 border border-slate-800/90 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {evaluation.status === CRITERION_STATUS.PASSED && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    {evaluation.status === CRITERION_STATUS.NEEDS_FIX && (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    {evaluation.status === CRITERION_STATUS.NOT_APPLICABLE && (
                      <MinusCircle className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-white">
                      {index + 1}. {evaluation.criterionName}
                    </span>
                    <span className="text-xs text-slate-500">({evaluation.weight}%)</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {exchangeCount > 0 && (
                      <span className="text-[11px] text-slate-400 font-mono">
                        {exchangeCount} chat turns
                      </span>
                    )}
                    <Badge variant="outline" className={getOutcomeBadgeClass(outcome)}>
                      {formatDebateOutcomeLabel(outcome)}
                    </Badge>
                    <Badge variant="outline" className={getStatusBadgeClass(evaluation.status)}>
                      {formatCriterionStatusLabel(evaluation.status)}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="bg-slate-900 text-slate-200 border-slate-700"
                    >
                      {scoreLabel}
                    </Badge>
                  </div>
                </div>

                <p className="text-xs text-slate-300">{evaluation.summary}</p>

                {overrideNote && (
                  <p dir="auto" className="text-xs text-amber-300/90">
                    <span className="font-semibold">Reviewer Note: </span>
                    {overrideNote}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}