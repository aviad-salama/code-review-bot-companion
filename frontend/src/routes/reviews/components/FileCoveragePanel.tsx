import { CheckCircle2, FileWarning, Filter } from 'lucide-react';
import { SKIP_REASON } from '../../../config';
import type { FilteredOutFile, SkipReason, SkippedSourceFile } from '../../../types';

interface FileCoveragePanelProps {
  analyzedFilePaths: string[];
  skippedFiles: SkippedSourceFile[];
  filteredOutFiles: FilteredOutFile[];
}

function formatSkipReason(reason: SkipReason): string {
  if (reason === SKIP_REASON.TOKEN_BUDGET_EXCEEDED) {
    return 'Token Budget Limit';
  }
  return 'Skipped';
}

/** Displays the 3-column transparency audit of inspected, budget-skipped, and filtered files. */
export function FileCoveragePanel({
  analyzedFilePaths,
  skippedFiles,
  filteredOutFiles,
}: FileCoveragePanelProps) {
  const skippedCount = skippedFiles.length;
  const filteredOutCount = filteredOutFiles.length;

  return (
    <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-4 grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
      <div className="space-y-2">
        <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Inspected Files ({analyzedFilePaths.length})</span>
        </div>
        <ul className="max-h-56 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-300 pr-2">
          {analyzedFilePaths.map((filePath) => (
            <li key={filePath} title={filePath} className="truncate">
              {filePath}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        <div className="font-semibold text-amber-400 flex items-center gap-1.5">
          <FileWarning className="w-3.5 h-3.5" />
          <span>Skipped — Budget Limit ({skippedCount})</span>
        </div>
        {skippedCount === 0 && (
          <p className="text-slate-500">
            All eligible source files fit within the token budget.
          </p>
        )}
        {skippedCount > 0 && (
          <ul className="max-h-56 overflow-y-auto space-y-2 font-mono text-[11px] text-slate-400 pr-2">
            {skippedFiles.map((item) => (
              <li key={`${item.path}-${item.reason}`} className="space-y-0.5">
                <div title={item.path} className="truncate text-slate-300">
                  {item.path}
                </div>
                <div className="font-sans text-[10px] text-amber-300/80">
                  {formatSkipReason(item.reason)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <div className="font-semibold text-slate-300 flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span>Filtered Out ({filteredOutCount})</span>
        </div>
        {filteredOutCount === 0 && (
          <p className="text-slate-500">No files were excluded by the pre-filter.</p>
        )}
        {filteredOutCount > 0 && (
          <ul className="max-h-56 overflow-y-auto space-y-2 font-mono text-[11px] text-slate-400 pr-2">
            {filteredOutFiles.map((item) => (
              <li key={`${item.path}-${item.reason}`} className="space-y-0.5">
                <div title={item.path} className="truncate text-slate-300">
                  {item.path}
                </div>
                <div className="font-sans text-[10px] text-slate-400">
                  {item.detail}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}