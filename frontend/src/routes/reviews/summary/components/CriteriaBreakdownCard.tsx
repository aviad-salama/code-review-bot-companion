import {
  AlertTriangle,
  CheckCircle2,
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
import { CRITERION_STATUS, DEBATE_OUTCOME } from '../../../../config';
import type { DebateOutcome, ReviewSession } from '../../../../types';
import {
  formatCriterionScore,
  formatCriterionStatusLabel,
  formatDebateOutcomeLabel,
  getOutcomeBadgeClass,
  getStatusBadgeClass,
} from '../../../../utils';

interface CriteriaBreakdownCardProps {
  session: ReviewSession;
}

/** Renders the complete 13-criteria final breakdown with scores and resolutions. */
export function CriteriaBreakdownCard({ session }: CriteriaBreakdownCardProps) {
  return (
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
          const outcome: DebateOutcome = discussion?.outcome ?? DEBATE_OUTCOME.OPEN;
          const exchangeCount = discussion?.exchangeCount ?? 0;
          const overrideNote = discussion?.overrideNote ?? null;
          const scoreLabel = formatCriterionScore(evaluation.score);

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
  );
}