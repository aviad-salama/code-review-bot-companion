import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileCode2,
  FileWarning,
  Filter,
  ListChecks,
} from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { CRITERION_STATUS, SKIP_REASON } from '../../../config';
import type { ReviewSession, SkipReason } from '../../../types';

interface ScoreHeaderProps {
  session: ReviewSession;
}

function formatSkipReason(reason: SkipReason): string {
  if (reason === SKIP_REASON.TOKEN_BUDGET_EXCEEDED) {
    return 'Token Budget Limit';
  }
  return 'Skipped';
}

/** Summarizes the project metadata, 3-column file coverage audit, and live quality score. */
export function ScoreHeader({ session }: ScoreHeaderProps) {
  const [isFilesOpen, setIsFilesOpen] = useState(false);

  const handleToggleFiles = useCallback(() => {
    setIsFilesOpen((prev) => !prev);
  }, []);

  let scoreColorClass = 'text-emerald-400';
  if (session.overallScore < 60) {
    scoreColorClass = 'text-red-400';
  } else if (session.overallScore < 80) {
    scoreColorClass = 'text-amber-400';
  }

  let needsFixCount = 0;
  for (const item of session.evaluations) {
    if (item.status === CRITERION_STATUS.NEEDS_FIX) {
      needsFixCount += 1;
    }
  }

  const scoreChanged = session.initialOverallScore !== session.overallScore;
  const skippedCount = session.skippedFiles.length;
  const filteredOutCount = session.filteredOutFiles.length;
  const eligibleFilesTotal = session.analyzedFilesCount + skippedCount;

  return (
    <Card className="bg-slate-900/70 border-slate-800 text-slate-100">
      <CardContent className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold text-white">{session.projectName}</h2>
              <Badge
                variant="outline"
                className="bg-indigo-500/10 text-indigo-300 border-indigo-500/30 flex items-center gap-1.5"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Model: {session.modelUsed}</span>
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <FileCode2 className="w-4 h-4 text-indigo-400" />
                {session.analyzedFilesCount} of {eligibleFilesTotal} source files inspected
              </span>

              <span className="flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-amber-400" />
                {needsFixCount} of 13 criteria require attention
              </span>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleToggleFiles}
                className="h-6 px-2 text-xs text-indigo-300 hover:text-indigo-200 hover:bg-slate-800"
              >
                <span>View File Coverage</span>
                {isFilesOpen && <ChevronUp className="w-3.5 h-3.5 ml-1" />}
                {!isFilesOpen && <ChevronDown className="w-3.5 h-3.5 ml-1" />}
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-slate-400">
                Quality Score
              </div>
              <div className={`text-3xl font-extrabold ${scoreColorClass}`}>
                {session.overallScore}
                <span className="text-base font-normal text-slate-500"> / 100</span>
              </div>
              {scoreChanged && (
                <div className="text-[11px] text-slate-400">
                  Initial: {session.initialOverallScore} / 100
                </div>
              )}
            </div>

            <Button asChild className="bg-indigo-600 hover:bg-indigo-500 text-white">
              <Link to={`/reviews/${session.id}/summary`}>Final Summary</Link>
            </Button>
          </div>
        </div>

        {isFilesOpen && (
          <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-4 grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Inspected Files ({session.analyzedFilesCount})</span>
              </div>
              <ul className="max-h-56 overflow-y-auto space-y-1 font-mono text-[11px] text-slate-300 pr-2">
                {session.analyzedFilePaths.map((filePath) => (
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
                  {session.skippedFiles.map((item) => (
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
                  {session.filteredOutFiles.map((item) => (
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
        )}
      </CardContent>
    </Card>
  );
}