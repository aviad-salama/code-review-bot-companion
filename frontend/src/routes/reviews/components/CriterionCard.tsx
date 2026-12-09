import {
  AlertTriangle,
  CheckCircle2,
  FileCode,
  MinusCircle,
} from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';
import { CRITERION_STATUS, FINDING_SEVERITY } from '../../../config';
import type {
  CriterionDiscussion,
  CriterionEvaluation,
  FindingSeverity,
} from '../../../types';
import { CriterionChatPanel } from './CriterionChatPanel';

interface CriterionCardProps {
  reviewId: string;
  evaluation: CriterionEvaluation;
  discussion: CriterionDiscussion | undefined;
  index: number;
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

/** Displays a single quality criterion evaluation along with its findings and debate panel. */
export function CriterionCard({
  reviewId,
  evaluation,
  discussion,
  index,
}: CriterionCardProps) {
  let scoreLabel = 'N/A';
  if (evaluation.score !== null) {
    scoreLabel = `${evaluation.score} / 10`;
  }

  let statusBadgeClass = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  let statusText = 'No Changes Needed';
  if (evaluation.status === CRITERION_STATUS.NEEDS_FIX) {
    statusBadgeClass = 'bg-amber-500/10 text-amber-400 border-amber-500/30';
    statusText = 'Needs Fix';
  } else if (evaluation.status === CRITERION_STATUS.NOT_APPLICABLE) {
    statusBadgeClass = 'bg-slate-800 text-slate-400 border-slate-700';
    statusText = 'Not Applicable';
  }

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
          {evaluation.findings.map((finding) => {
            let lineRange = `Lines ${finding.startLine}–${finding.endLine}`;
            if (finding.startLine === finding.endLine) {
              lineRange = `Line ${finding.startLine}`;
            }

            const summarySnippet = finding.explanation.slice(0, 20);
            const findingKey = `${finding.file}-${finding.startLine}-${finding.endLine}-${finding.severity}-${summarySnippet}`;

            return (
              <div
                key={findingKey}
                className="rounded-lg bg-slate-950/90 border border-slate-800 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-indigo-300">
                    <FileCode className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{finding.file}</span>
                    <span className="text-slate-500">({lineRange})</span>
                  </div>
                  <Badge variant="outline" className={getSeverityBadgeClass(finding.severity)}>
                    {finding.severity}
                  </Badge>
                </div>

                <p className="text-sm text-slate-200">{finding.explanation}</p>

                <div className="text-xs text-emerald-300/90 bg-emerald-950/30 border border-emerald-900/50 rounded p-2.5">
                  <span className="font-semibold">Suggested Fix: </span>
                  {finding.suggestion}
                </div>
              </div>
            );
          })}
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