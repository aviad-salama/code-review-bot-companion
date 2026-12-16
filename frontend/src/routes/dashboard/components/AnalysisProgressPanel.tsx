import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
} from 'lucide-react';
import { PROGRESS_STATUS } from '../../../config';
import type { AnalysisProgressEvent } from '../../../types';

interface AnalysisProgressPanelProps {
  events: AnalysisProgressEvent[];
  isRunning: boolean;
}

/** Streams live analysis progress steps, model fallbacks, and elapsed time to the reviewer. */
export function AnalysisProgressPanel({
  events,
  isRunning,
}: AnalysisProgressPanelProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    const startedAt = Date.now();
    setElapsedSeconds(0);

    const timerId = window.setInterval(() => {
      const nextSeconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSeconds(nextSeconds);
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isRunning]);

  if (!isRunning && events.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg bg-slate-950 border border-slate-800 p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          {isRunning && <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />}
          {!isRunning && <AlertCircle className="w-4 h-4 text-amber-400" />}
          <span>{isRunning && 'Live Analysis Progress'}{!isRunning && 'Last Analysis Log'}</span>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>{elapsedSeconds}s elapsed</span>
        </div>
      </div>

      <ul className="space-y-2 text-xs">
        {events.map((event, index) => {
          const isLatestActive = isRunning
            && index === events.length - 1
            && event.status === PROGRESS_STATUS.INFO;

          let textClass = 'text-slate-300';
          if (event.status === PROGRESS_STATUS.SUCCESS) {
            textClass = 'text-emerald-300';
          } else if (event.status === PROGRESS_STATUS.WARNING) {
            textClass = 'text-amber-300';
          } else if (event.status === PROGRESS_STATUS.ERROR) {
            textClass = 'text-red-400';
          }

          const eventKey = `${event.timestamp}-${event.status}-${event.message.slice(0, 24)}`;

          return (
            <li key={eventKey} className="flex items-start gap-2">
              {isLatestActive && (
                <Loader2 className="w-3.5 h-3.5 mt-0.5 animate-spin text-indigo-400 shrink-0" />
              )}
              {!isLatestActive && event.status === PROGRESS_STATUS.INFO && (
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-slate-500 shrink-0" />
              )}
              {event.status === PROGRESS_STATUS.SUCCESS && (
                <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-emerald-400 shrink-0" />
              )}
              {event.status === PROGRESS_STATUS.WARNING && (
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-400 shrink-0" />
              )}
              {event.status === PROGRESS_STATUS.ERROR && (
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 text-red-400 shrink-0" />
              )}
              <span className={textClass}>{event.message}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}