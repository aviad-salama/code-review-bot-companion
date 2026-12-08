import { Link } from 'react-router-dom';
import { Cpu, FileCode2, ListChecks } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import { CRITERION_STATUS } from '../../../config';
import type { ReviewSession } from '../../../types';

interface ScoreHeaderProps {
  session: ReviewSession;
}

/** Summarizes the project metadata, AI model used, and overall weighted quality score. */
export function ScoreHeader({ session }: ScoreHeaderProps) {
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

  return (
    <Card className="bg-slate-900/70 border-slate-800 text-slate-100">
      <CardContent className="p-6 flex flex-wrap items-center justify-between gap-6">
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
              {session.analyzedFilesCount} files inspected
            </span>
            <span className="flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-amber-400" />
              {needsFixCount} of 13 criteria require attention
            </span>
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
          </div>

          <Button asChild className="bg-indigo-600 hover:bg-indigo-500 text-white">
            <Link to={`/reviews/${session.id}/summary`}>Final Summary</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
