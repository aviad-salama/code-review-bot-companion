import { Link, Outlet } from 'react-router-dom';
import { Code2 } from 'lucide-react';
import { Badge } from '../ui/badge';
import { useHealthCheck } from '../../hooks';
import { Breadcrumbs } from './Breadcrumbs';

/** Renders the shared page frame and reports API health in the header. */
export function AppLayout() {
  const { isSuccess, isLoading, isError } = useHealthCheck();

  let badgeText = 'Checking API...';
  let badgeClass = 'bg-slate-800 text-slate-300 border-slate-700';

  if (isSuccess) {
    badgeText = 'Backend Connected';
    badgeClass = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
  } else if (isError) {
    badgeText = 'Backend Offline';
    badgeClass = 'bg-red-500/10 text-red-400 border-red-500/30';
  } else if (isLoading) {
    badgeText = 'Connecting...';
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600/20 border border-indigo-500/30 text-indigo-400">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white leading-tight">
                Code Review Bot Companion
              </h1>
              <p className="text-xs text-slate-400">
                13-Criteria AI Code Inspection & Interactive Review
              </p>
            </div>
          </Link>

          <Badge variant="outline" className={badgeClass}>
            {badgeText}
          </Badge>
        </div>

        <div className="max-w-6xl mx-auto px-6 py-2 border-t border-slate-800/70">
          <Breadcrumbs />
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
