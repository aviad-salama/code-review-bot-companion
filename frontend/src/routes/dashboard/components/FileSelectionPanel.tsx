import { useCallback, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  CheckCircle2,
  Filter,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import type { PreScanFileEntry } from '../../../types';
import { ESTIMATED_BUDGET_BYTES, MAX_UPLOAD_FILES } from '../../../utils';

interface FileSelectionPanelProps {
  entries: PreScanFileEntry[];
  disabled: boolean;
  onToggleFile: (filePath: string) => void;
  onResetDefaults: () => void;
}

interface SelectableFileRowProps {
  entry: PreScanFileEntry;
  disabled: boolean;
  limitReached: boolean;
  onToggle: (filePath: string) => void;
}

function formatSizeKb(sizeBytes: number): string {
  if (sizeBytes === 0) {
    return '';
  }
  const kb = Math.max(1, Math.round(sizeBytes / 1024));
  return `${kb} KB`;
}

function SelectableFileRow({
  entry,
  disabled,
  limitReached,
  onToggle,
}: SelectableFileRowProps) {
  const handleClick = useCallback(() => {
    onToggle(entry.path);
  }, [entry.path, onToggle]);

  const sizeLabel = formatSizeKb(entry.sizeBytes);
  const isManuallyIncluded = entry.included && !entry.autoIncluded;

  let canClickAdd = entry.canToggle && !disabled && !limitReached;
  if (entry.included) {
    canClickAdd = false;
  }

  return (
    <li className="flex items-start justify-between gap-2 rounded-md bg-slate-900/70 border border-slate-800/80 px-2.5 py-2">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            title={entry.path}
            className="truncate font-mono text-[11px] text-slate-200"
          >
            {entry.path}
          </span>
          {sizeLabel && (
            <span className="text-[10px] text-slate-500 shrink-0">{sizeLabel}</span>
          )}
          {isManuallyIncluded && (
            <Badge
              variant="outline"
              className="text-[9px] px-1.5 py-0 bg-indigo-500/15 text-indigo-300 border-indigo-500/30 shrink-0"
            >
              Manual
            </Badge>
          )}
        </div>

        {!entry.included && entry.currentDetail && (
          <div className="text-[10px] text-slate-400">{entry.currentDetail}</div>
        )}
      </div>

      {entry.included && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={handleClick}
          title="Exclude from scan"
          className="h-6 w-6 p-0 text-slate-400 hover:text-amber-300 hover:bg-slate-800 shrink-0"
        >
          <Minus className="w-3.5 h-3.5" />
        </Button>
      )}

      {!entry.included && entry.canToggle && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!canClickAdd}
          onClick={handleClick}
          title="Include in scan"
          className="h-6 w-6 p-0 text-slate-400 hover:text-emerald-300 hover:bg-slate-800 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      )}

      {!entry.included && !entry.canToggle && (
        <span
          title="Cannot be scanned as source code"
          className="h-6 w-6 flex items-center justify-center text-slate-600 shrink-0"
        >
          <Lock className="w-3 h-3" />
        </span>
      )}
    </li>
  );
}

/** Interactive two-column file selector letting reviewers customize pre-filtered scan scope. */
export function FileSelectionPanel({
  entries,
  disabled,
  onToggleFile,
  onResetDefaults,
}: FileSelectionPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(event.target.value);
  }, []);

  const {
    includedEntries,
    excludedEntries,
    totalIncludedBytes,
    hasManualChanges,
  } = useMemo(() => {
    const includedList: PreScanFileEntry[] = [];
    const excludedList: PreScanFileEntry[] = [];
    let bytesSum = 0;
    let modified = false;

    for (const entry of entries) {
      if (entry.included !== entry.autoIncluded) {
        modified = true;
      }

      if (entry.included) {
        includedList.push(entry);
        bytesSum += entry.sizeBytes;
      } else {
        excludedList.push(entry);
      }
    }

    return {
      includedEntries: includedList,
      excludedEntries: excludedList,
      totalIncludedBytes: bytesSum,
      hasManualChanges: modified,
    };
  }, [entries]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleIncluded = useMemo(() => {
    if (!normalizedQuery) {
      return includedEntries;
    }
    return includedEntries.filter((item) => item.path.toLowerCase().includes(normalizedQuery));
  }, [includedEntries, normalizedQuery]);

  const visibleExcluded = useMemo(() => {
    if (!normalizedQuery) {
      return excludedEntries;
    }
    return excludedEntries.filter((item) => {
      const matchesPath = item.path.toLowerCase().includes(normalizedQuery);
      const matchesDetail = (item.currentDetail ?? '').toLowerCase().includes(normalizedQuery);
      return matchesPath || matchesDetail;
    });
  }, [excludedEntries, normalizedQuery]);

  const totalKb = Math.round(totalIncludedBytes / 1024);
  const budgetKb = Math.round(ESTIMATED_BUDGET_BYTES / 1024);
  const isOverBudgetEstimate = totalIncludedBytes > ESTIMATED_BUDGET_BYTES;
  const uploadLimitReached = includedEntries.length >= MAX_UPLOAD_FILES;

  let budgetClass = 'text-slate-400';
  if (isOverBudgetEstimate) {
    budgetClass = 'text-amber-400';
  }

  return (
    <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-55 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={handleSearchChange}
            disabled={disabled}
            placeholder="Filter files by path or reason..."
            className="h-8 pl-8 bg-slate-900 border-slate-800 text-xs text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className={budgetClass}>
            Estimated payload: ~{totalKb} KB / {budgetKb} KB budget
          </span>

          {hasManualChanges && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={onResetDefaults}
              className="h-7 px-2 text-xs text-indigo-300 hover:text-indigo-200 hover:bg-slate-800"
            >
              <RotateCcw className="w-3 h-3 mr-1.5" />
              Reset to Default Filter
            </Button>
          )}
        </div>
      </div>

      {isOverBudgetEstimate && (
        <p className="text-[11px] text-amber-300/90 bg-amber-950/30 border border-amber-800/50 rounded-md px-3 py-2">
          Selected files exceed the ~{budgetKb} KB single-pass budget. You can exclude non-essential
          files with &ldquo;&minus;&rdquo; below, or let the server automatically prioritize core
          source files.
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Will Be Inspected ({includedEntries.length})</span>
            </span>
            <span className="text-[11px] text-slate-500">Click &minus; to exclude</span>
          </div>

          {visibleIncluded.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-md">
              No matching files selected for inspection.
            </p>
          )}

          {visibleIncluded.length > 0 && (
            <ul className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {visibleIncluded.map((entry) => (
                <SelectableFileRow
                  key={entry.path}
                  entry={entry}
                  disabled={disabled}
                  limitReached={uploadLimitReached}
                  onToggle={onToggleFile}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Excluded Files ({excludedEntries.length})</span>
            </span>
            <span className="text-[11px] text-slate-500">Click + to include text files</span>
          </div>

          {visibleExcluded.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-md">
              No matching excluded files.
            </p>
          )}

          {visibleExcluded.length > 0 && (
            <ul className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {visibleExcluded.map((entry) => (
                <SelectableFileRow
                  key={entry.path}
                  entry={entry}
                  disabled={disabled}
                  limitReached={uploadLimitReached}
                  onToggle={onToggleFile}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}