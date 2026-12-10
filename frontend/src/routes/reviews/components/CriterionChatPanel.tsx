import { useCallback, useState } from 'react';
import {
  AlertCircle,
  CheckCheck,
  Gavel,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { DEBATE_OUTCOME, MAX_DEBATE_TURNS } from '../../../config';
import type { DebateOutcome } from '../../../config';
import { useAcceptBotVerdict } from '../../../hooks';
import type { CriterionDiscussion, CriterionEvaluation } from '../../../types';
import { formatDebateOutcomeLabel, getOutcomeBadgeClass } from '../../../utils';
import { CriterionChatThread } from './CriterionChatThread';
import { CriterionOverrideForm } from './CriterionOverrideForm';

interface CriterionChatPanelProps {
  reviewId: string;
  evaluation: CriterionEvaluation;
  discussion: CriterionDiscussion | undefined;
}

/** Coordinates the criterion action bar, override form, and interactive chat thread. */
export function CriterionChatPanel({
  reviewId,
  evaluation,
  discussion,
}: CriterionChatPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isOverrideOpen, setIsOverrideOpen] = useState(false);
  const acceptMutation = useAcceptBotVerdict();

  const messages = discussion?.messages ?? [];
  const exchangeCount = discussion?.exchangeCount ?? 0;
  const maxExchanges = discussion?.maxExchanges ?? MAX_DEBATE_TURNS;
  const outcome: DebateOutcome = discussion?.outcome ?? DEBATE_OUTCOME.OPEN;
  const isLocked = discussion?.isLocked ?? false;
  const overrideNoteSaved = discussion?.overrideNote ?? null;

  const handleTogglePanel = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const handleToggleOverrideForm = useCallback(() => {
    setIsOverrideOpen((prev) => !prev);
  }, []);

  const handleOverrideSuccess = useCallback(() => {
    setIsOverrideOpen(false);
    setIsOpen(true);
  }, []);

  const handleAcceptBotVerdict = useCallback(() => {
    if (acceptMutation.isPending) {
      return;
    }

    acceptMutation.mutate({
      reviewId,
      criterionId: evaluation.criterionId,
    });
  }, [acceptMutation, evaluation.criterionId, reviewId]);

  let toggleButtonLabel = 'Discuss / Challenge Criterion';
  if (isOpen) {
    toggleButtonLabel = 'Hide Discussion';
  } else if (messages.length > 0) {
    toggleButtonLabel = `View Discussion (${messages.length} messages)`;
  }

  let acceptError = '';
  if (acceptMutation.isError && acceptMutation.error instanceof Error) {
    acceptError = acceptMutation.error.message;
  }

  return (
    <div className="border-t border-slate-800/80 px-6 py-3 bg-slate-950/40 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleTogglePanel}
            className="text-xs text-indigo-300 hover:text-indigo-200 hover:bg-slate-800/80 px-2.5"
          >
            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
            {toggleButtonLabel}
          </Button>

          {outcome !== DEBATE_OUTCOME.OPEN && (
            <Badge variant="outline" className={`text-[11px] ${getOutcomeBadgeClass(outcome)}`}>
              {formatDebateOutcomeLabel(outcome)}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isLocked && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={acceptMutation.isPending}
              onClick={handleAcceptBotVerdict}
              className="text-xs border-emerald-700/60 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-300"
            >
              {acceptMutation.isPending && (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              )}
              {!acceptMutation.isPending && (
                <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
              )}
              Accept Bot Verdict
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleToggleOverrideForm}
            className="text-xs border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
          >
            <Gavel className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
            Override Verdict
          </Button>
        </div>
      </div>

      {overrideNoteSaved && (
        <div
          dir="auto"
          className="text-xs text-amber-200/90 bg-amber-950/30 border border-amber-800/50 rounded-md px-3 py-2"
        >
          <span className="font-semibold">Reviewer Note: </span>
          {overrideNoteSaved}
        </div>
      )}

      {isOverrideOpen && (
        <CriterionOverrideForm
          reviewId={reviewId}
          evaluation={evaluation}
          onSuccess={handleOverrideSuccess}
          onCancel={handleToggleOverrideForm}
        />
      )}

      {isOpen && (
        <CriterionChatThread
          reviewId={reviewId}
          criterionId={evaluation.criterionId}
          messages={messages}
          exchangeCount={exchangeCount}
          maxExchanges={maxExchanges}
          isLocked={isLocked}
        />
      )}

      {acceptError && (
        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950/40 border border-red-800/60 rounded-md p-2.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{acceptError}</span>
        </div>
      )}
    </div>
  );
}