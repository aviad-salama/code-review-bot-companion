import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../../components/ui/card';
import { CRITERION_STATUS, DEBATE_OUTCOME } from '../../../../config';
import type { DebateOutcome, ReviewSession } from '../../../../types';
import {
  formatCriterionScore,
  formatDebateOutcomeLabel,
  getFindingKey,
  getOutcomeBadgeClass,
} from '../../../../utils';
import { FindingItem } from '../../components';

interface ActionItemsCardProps {
  session: ReviewSession;
}

/** Displays all criteria still requiring fixes along with their verified findings. */
export function ActionItemsCard({ session }: ActionItemsCardProps) {
  const actionItems = session.evaluations.filter(
    (item) => item.status === CRITERION_STATUS.NEEDS_FIX,
  );

  return (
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
          const scoreLabel = formatCriterionScore(evaluation.score);
          const outcome: DebateOutcome = discussion?.outcome ?? DEBATE_OUTCOME.OPEN;
          const overrideNote = discussion?.overrideNote ?? null;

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
                  {evaluation.findings.map((finding) => (
                    <FindingItem key={getFindingKey(finding)} finding={finding} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}