import { FileCode } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import type { CriterionFinding } from '../../../types';
import { formatLineRange, getSeverityBadgeClass } from '../../../utils';

interface FindingItemProps {
  finding: CriterionFinding;
}

/** Renders a single code finding with file path, line span, severity, and fix suggestion. */
export function FindingItem({ finding }: FindingItemProps) {
  const lineRange = formatLineRange(finding.startLine, finding.endLine);

  return (
    <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono text-indigo-300">
          <FileCode className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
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
}