import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FolderPlus,
  MessageSquare,
} from 'lucide-react';
import { Badge } from '../../../../components/ui/badge';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent } from '../../../../components/ui/card';
import { CRITERION_STATUS, DEBATE_OUTCOME } from '../../../../config';
import type { ReviewSession } from '../../../../types';
import {
  buildSummaryMarkdown,
  downloadSummaryMarkdown,
  formatScoreDelta,
} from '../../../../utils';

interface SummaryHeaderProps {
  session: ReviewSession;
}

/** Displays score comparison, final review metrics, and Markdown export actions. */
export function SummaryHeader({ session }: SummaryHeaderProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
  }, []);

  const handleCopyMarkdown = useCallback(() => {
    const markdown = buildSummaryMarkdown(session);
    setCopyError('');

    navigator.clipboard.writeText(markdown)
      .then(() => {
        setIsCopied(true);
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = window.setTimeout(() => {
          setIsCopied(false);
        }, 2000);
      })
      .catch(() => {
        setCopyError('Could not access clipboard. Use Download .md instead.');
      });
  }, [session]);

  const handleDownloadMarkdown = useCallback(() => {
    const markdown = buildSummaryMarkdown(session);
    downloadSummaryMarkdown(session.projectName, markdown);
  }, [session]);

  let needsFixCount = 0;
  let passedCount = 0;
  let notApplicableCount = 0;
  let reviewedDecisionsCount = 0;

  for (const evaluation of session.evaluations) {
    if (evaluation.status === CRITERION_STATUS.NEEDS_FIX) {
      needsFixCount += 1;
    } else if (evaluation.status === CRITERION_STATUS.NOT_APPLICABLE) {
      notApplicableCount += 1;
    } else {
      passedCount += 1;
    }

    const discussion = session.discussions[evaluation.criterionId];
    if (discussion && discussion.outcome !== DEBATE_OUTCOME.OPEN) {
      reviewedDecisionsCount += 1;
    }
  }

  const scoreDiff = Math.round((session.overallScore - session.initialOverallScore) * 10) / 10;
  const deltaText = formatScoreDelta(session.initialOverallScore, session.overallScore);

  let deltaBadgeClass = 'bg-slate-800 text-slate-300 border-slate-700';
  let deltaLabel = 'No Score Change';
  if (scoreDiff > 0) {
    deltaBadgeClass = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    deltaLabel = `${deltaText} pts after discussion`;
  } else if (scoreDiff < 0) {
    deltaBadgeClass = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    deltaLabel = `${deltaText} pts after discussion`;
  }

  let finalScoreColorClass = 'text-emerald-400';
  if (session.overallScore < 60) {
    finalScoreColorClass = 'text-red-400';
  } else if (session.overallScore < 80) {
    finalScoreColorClass = 'text-amber-400';
  }

  return (
    <Card className="bg-slate-900/70 border-slate-800 text-slate-100">
      <CardContent className="p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs uppercase tracking-wider text-indigo-400 font-semibold">
              Final Review Summary Report
            </div>
            <h2 className="text-2xl font-bold text-white">{session.projectName}</h2>
            <p className="text-xs text-slate-400">
              {session.analyzedFilesCount} files inspected &middot; Model: {session.modelUsed}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyMarkdown}
              className="border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100"
            >
              {isCopied && <Check className="w-4 h-4 mr-1.5 text-emerald-400" />}
              {!isCopied && <Copy className="w-4 h-4 mr-1.5 text-indigo-400" />}
              {isCopied && 'Copied Markdown'}
              {!isCopied && 'Copy Markdown'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadMarkdown}
              className="border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100"
            >
              <Download className="w-4 h-4 mr-1.5 text-indigo-400" />
              Download .md
            </Button>

            <Button
              asChild
              variant="outline"
              size="sm"
              className="border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
            >
              <Link to={`/reviews/${session.id}`}>
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back to Criteria
              </Link>
            </Button>

            <Button
              asChild
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <Link to="/">
                <FolderPlus className="w-4 h-4 mr-1.5" />
                New Review
              </Link>
            </Button>
          </div>
        </div>

        {copyError && (
          <p className="text-xs text-amber-400">{copyError}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-500">
                  Initial Score
                </div>
                <div className="text-2xl font-bold text-slate-300">
                  {session.initialOverallScore}
                  <span className="text-xs font-normal text-slate-500"> / 100</span>
                </div>
              </div>

              <ArrowRight className="w-5 h-5 text-slate-600 shrink-0" />

              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-400">
                  Final Score
                </div>
                <div className={`text-3xl font-extrabold ${finalScoreColorClass}`}>
                  {session.overallScore}
                  <span className="text-sm font-normal text-slate-500"> / 100</span>
                </div>
              </div>
            </div>

            <Badge variant="outline" className={deltaBadgeClass}>
              {deltaLabel}
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3 text-center">
              <div className="text-xl font-bold text-amber-400">{needsFixCount}</div>
              <div className="text-[11px] text-slate-400">Needs Fix</div>
            </div>

            <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3 text-center">
              <div className="text-xl font-bold text-emerald-400">{passedCount}</div>
              <div className="text-[11px] text-slate-400">Passed</div>
            </div>

            <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3 text-center">
              <div className="text-xl font-bold text-slate-400">{notApplicableCount}</div>
              <div className="text-[11px] text-slate-400">N/A</div>
            </div>

            <div className="rounded-lg bg-slate-950/90 border border-slate-800 p-3 text-center">
              <div className="text-xl font-bold text-indigo-400 flex items-center justify-center gap-1">
                <MessageSquare className="w-4 h-4" />
                <span>{reviewedDecisionsCount}</span>
              </div>
              <div className="text-[11px] text-slate-400">Reviewed</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}