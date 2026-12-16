import {
  AlertTriangle,
  CheckCircle2,
  MinusCircle,
} from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';
import { CRITERION_STATUS } from '../../../config';
import type { CriterionDiscussion, CriterionEvaluation } from '../../../types';
import {
  formatCriterionScore,
  formatCriterionStatusLabel,
  getFindingKey,
  getStatusBadgeClass,
} from '../../../utils';
import { CriterionChatPanel } from './CriterionChatPanel';
import { FindingItem } from './FindingItem';

interface CriterionCardProps {
  reviewId: string;
  evaluation: CriterionEvaluation;
  discussion: CriterionDiscussion | undefined;
  index: number;
}

/** Displays a single quality criterion evaluation along with its findings and debate panel. */
export function CriterionCard({
  reviewId,
  evaluation,
  discussion,
  index,
}: CriterionCardProps) {
  const scoreLabel = formatCriterionScore(evaluation.score);
  const statusBadgeClass = getStatusBadgeClass(evaluation.status);
  const statusText = formatCriterionStatusLabel(evaluation.status);

  return (
    <Card className="bg-slate-900/60 border-slate-800 text-slate-100 overflow-hidden">
      <CardHeader className="pb-3 flex flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {evaluation.status === CRITERION_STATUS.PASSED && (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            {evaluation.status === CRITERION_STATUS.NEEDS_FIX && (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            {evaluation.status === CRITERION_STATUS.NOT_APPLICABLE && (
              <MinusCircle className="w-4 h-4 text-slate-500 shrink-0" />
            )}
            <CardTitle className="text-base text-white">
              {index + 1}. {evaluation.criterionName}
            </CardTitle>
            <span className="text-xs text-slate-500">(Weight: {evaluation.weight}%)</span>
          </div>
          <p className="text-sm text-slate-300">{evaluation.summary}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline" className={statusBadgeClass}>
            {statusText}
          </Badge>
          <Badge variant="outline" className="bg-slate-950 text-slate-200 border-slate-700">
            {scoreLabel}
          </Badge>
        </div>
      </CardHeader>

      {evaluation.findings.length > 0 && (
        <CardContent className="pt-0 space-y-3">
          {evaluation.findings.map((finding) => (
            <FindingItem key={getFindingKey(finding)} finding={finding} />
          ))}
        </CardContent>
      )}

      <CriterionChatPanel
        reviewId={reviewId}
        evaluation={evaluation}
        discussion={discussion}
      />
    </Card>
  );
}