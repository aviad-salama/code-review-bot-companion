import { useCallback, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Gavel,
  Loader2,
  Lock,
  MessageSquare,
  Send,
} from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import {
  CHAT_ROLE,
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  MAX_DEBATE_TURNS,
} from '../../../config';
import type { CriterionStatus, DebateOutcome } from '../../../config';
import {
  useAcceptBotVerdict,
  useOverrideCriterion,
  useSendCriterionChat,
} from '../../../hooks';
import type {
  CriterionDiscussion,
  CriterionEvaluation,
  CriterionOverridePayload,
} from '../../../types';

interface CriterionChatPanelProps {
  reviewId: string;
  evaluation: CriterionEvaluation;
  discussion: CriterionDiscussion | undefined;
}

function getOutcomeLabel(outcome: DebateOutcome): string {
  switch (outcome) {
    case DEBATE_OUTCOME.CONSENSUS_UPDATED:
      return 'Consensus Reached (Updated)';
    case DEBATE_OUTCOME.CONSENSUS_KEPT:
      return 'Accepted Bot Verdict';
    case DEBATE_OUTCOME.TURN_LIMIT_REACHED:
      return 'Turn Limit Reached — Awaiting Reviewer Decision';
    case DEBATE_OUTCOME.REVIEWER_OVERRIDDEN:
      return 'Overridden by Reviewer';
    case DEBATE_OUTCOME.IN_PROGRESS:
      return 'Discussion Active';
    default:
      return 'Open';
  }
}

/** Interactive per-criterion chat, accept-verdict action, and manual override panel. */
export function CriterionChatPanel({
  reviewId,
  evaluation,
  discussion,
}: CriterionChatPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isOverrideOpen, setIsOverrideOpen] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');
  const [overrideStatus, setOverrideStatus] = useState<CriterionStatus>(evaluation.status);
  const [overrideScore, setOverrideScore] = useState<string>(() => {
    if (evaluation.score !== null) {
      return String(evaluation.score);
    }
    return '10';
  });
  const [overrideNote, setOverrideNote] = useState('');

  const chatMutation = useSendCriterionChat();
  const acceptMutation = useAcceptBotVerdict();
  const overrideMutation = useOverrideCriterion();

  let messages = discussion?.messages;
  if (!messages) {
    messages = [];
  }

  let exchangeCount = 0;
  let maxExchanges = MAX_DEBATE_TURNS;
  let outcome: DebateOutcome = DEBATE_OUTCOME.OPEN;
  let isLocked = false;
  let overrideNoteSaved: string | null = null;

  if (discussion) {
    exchangeCount = discussion.exchangeCount;
    maxExchanges = discussion.maxExchanges;
    outcome = discussion.outcome;
    isLocked = discussion.isLocked;
    overrideNoteSaved = discussion.overrideNote;
  }

  const handleTogglePanel = useCallback(() => {
    setIsOpen((prev) => !prev);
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

  const handleToggleOverrideForm = useCallback(() => {
    setOverrideStatus(evaluation.status);
    if (evaluation.score !== null) {
      setOverrideScore(String(evaluation.score));
    } else {
      setOverrideScore('10');
    }
    setIsOverrideOpen((prev) => !prev);
  }, [evaluation.score, evaluation.status]);

  const handleDraftChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDraftMessage(event.target.value);
  }, []);

  const handleOverrideStatusChange = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
    const nextValue = event.target.value as CriterionStatus;
    setOverrideStatus(nextValue);
    if (nextValue === CRITERION_STATUS.PASSED) {
      setOverrideScore('10');
    }
  }, []);

  const handleOverrideScoreChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setOverrideScore(event.target.value);
  }, []);

  const handleOverrideNoteChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setOverrideNote(event.target.value);
  }, []);

  const handleSendChat = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draftMessage.trim();
    if (!trimmed || chatMutation.isPending || isLocked) {
      return;
    }

    chatMutation.mutate(
      {
        reviewId,
        criterionId: evaluation.criterionId,
        message: trimmed,
      },
      {
        onSuccess: () => {
          setDraftMessage('');
          setIsOpen(true);
        },
      },
    );
  }, [chatMutation, draftMessage, evaluation.criterionId, isLocked, reviewId]);

  const handleApplyOverride = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (overrideMutation.isPending) {
      return;
    }

    let parsedScore: number | null = null;
    if (overrideStatus !== CRITERION_STATUS.NOT_APPLICABLE) {
      const numeric = Number(overrideScore);
      if (!Number.isNaN(numeric)) {
        parsedScore = Math.max(0, Math.min(10, numeric));
      } else if (overrideStatus === CRITERION_STATUS.PASSED) {
        parsedScore = 10;
      } else {
        parsedScore = 7;
      }
    }

    const payload: CriterionOverridePayload = {
      status: overrideStatus,
      score: parsedScore,
    };

    const trimmedNote = overrideNote.trim();
    if (trimmedNote.length > 0) {
      payload.note = trimmedNote;
    }

    overrideMutation.mutate(
      {
        reviewId,
        criterionId: evaluation.criterionId,
        payload,
      },
      {
        onSuccess: () => {
          setIsOverrideOpen(false);
          setIsOpen(true);
        },
      },
    );
  }, [
    evaluation.criterionId,
    overrideMutation,
    overrideNote,
    overrideScore,
    overrideStatus,
    reviewId,
  ]);

  let activeError = '';
  if (chatMutation.isError && chatMutation.error instanceof Error) {
    activeError = chatMutation.error.message;
  } else if (acceptMutation.isError && acceptMutation.error instanceof Error) {
    activeError = acceptMutation.error.message;
  } else if (overrideMutation.isError && overrideMutation.error instanceof Error) {
    activeError = overrideMutation.error.message;
  }

  let toggleButtonLabel = 'Discuss / Challenge Criterion';
  if (isOpen) {
    toggleButtonLabel = 'Hide Discussion';
  } else if (messages.length > 0) {
    toggleButtonLabel = `View Discussion (${messages.length} messages)`;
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
            <Badge
              variant="outline"
              className="text-[11px] bg-slate-900 text-slate-300 border-slate-700"
            >
              {getOutcomeLabel(outcome)}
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
        <div className="text-xs text-amber-200/90 bg-amber-950/30 border border-amber-800/50 rounded-md px-3 py-2">
          <span className="font-semibold">Reviewer Note: </span>
          {overrideNoteSaved}
        </div>
      )}

      {isOverrideOpen && (
        <form
          onSubmit={handleApplyOverride}
          className="rounded-lg bg-slate-900 border border-slate-700 p-3.5 space-y-3"
        >
          <div className="text-xs font-semibold text-white">
            Override Bot Verdict (Stops Debate & Applies Reviewer Decision)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label htmlFor={`status-${evaluation.criterionId}`} className="block space-y-1">
              <span className="block text-[11px] text-slate-400">Final Status</span>
              <select
                id={`status-${evaluation.criterionId}`}
                value={overrideStatus}
                onChange={handleOverrideStatusChange}
                className="w-full h-9 rounded-md bg-slate-950 border border-slate-700 px-2.5 text-xs text-slate-100"
              >
                <option value={CRITERION_STATUS.PASSED}>No Changes Needed (Passed)</option>
                <option value={CRITERION_STATUS.NEEDS_FIX}>Needs Fix</option>
                <option value={CRITERION_STATUS.NOT_APPLICABLE}>Not Applicable (N/A)</option>
              </select>
            </label>

            <label htmlFor={`score-${evaluation.criterionId}`} className="block space-y-1">
              <span className="block text-[11px] text-slate-400">Score (0–10)</span>
              <Input
                id={`score-${evaluation.criterionId}`}
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={overrideScore}
                onChange={handleOverrideScoreChange}
                disabled={overrideStatus === CRITERION_STATUS.NOT_APPLICABLE}
                className="h-9 bg-slate-950 border-slate-700 text-xs text-slate-100"
              />
            </label>

            <label htmlFor={`note-${evaluation.criterionId}`} className="block space-y-1">
              <span className="block text-[11px] text-slate-400">Reason / Note (Optional)</span>
              <Input
                id={`note-${evaluation.criterionId}`}
                value={overrideNote}
                onChange={handleOverrideNoteChange}
                placeholder="e.g. Intentional prototype trade-off"
                className="h-9 bg-slate-950 border-slate-700 text-xs text-slate-100"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleToggleOverrideForm}
              className="text-xs text-slate-400"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={overrideMutation.isPending}
              className="text-xs bg-amber-600 hover:bg-amber-500 text-white"
            >
              {overrideMutation.isPending && (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              )}
              {!overrideMutation.isPending && (
                <Check className="w-3.5 h-3.5 mr-1.5" />
              )}
              Lock Overridden Verdict
            </Button>
          </div>
        </form>
      )}

      {isOpen && (
        <div className="rounded-lg bg-slate-950 border border-slate-800 p-3.5 space-y-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              Challenge a finding,
              point out a missed bug (cite file & line), or ask for clarification.
            </span>
            <span className="font-mono text-slate-300">
              Turns: {exchangeCount} / {maxExchanges}
            </span>
          </div>

          {messages.length > 0 && (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {messages.map((msg) => {
                const isUser = msg.role === CHAT_ROLE.USER;
                let bubbleClass = 'bg-slate-900 border-slate-800 text-slate-200 mr-6';
                let speakerLabel = 'AI Companion';
                if (isUser) {
                  bubbleClass = 'bg-indigo-950/60 border-indigo-800/60 text-indigo-100 ml-6';
                  speakerLabel = 'You (Reviewer)';
                }

                const formattedContent = msg.content.replace(/\\n/g, '\n');

                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-2.5 text-xs space-y-1 ${bubbleClass}`}
                  >
                    <div className="font-semibold text-[11px] opacity-75">{speakerLabel}</div>
                    <p dir="auto" className="whitespace-pre-wrap leading-relaxed">
                      {formattedContent}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {isLocked && (
            <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/30 border border-amber-800/50 rounded-md p-2.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                This discussion is closed.
                Use &ldquo;Override Verdict&rdquo; above if you wish to change the final decision.
              </span>
            </div>
          )}

          {!isLocked && (
            <form onSubmit={handleSendChat} className="flex items-center gap-2">
              <Input
                dir="auto"
                value={draftMessage}
                onChange={handleDraftChange}
                disabled={chatMutation.isPending}
                placeholder="Ask a question, challenge a finding, or cite lines..."
                className="bg-slate-900 border-slate-700 text-xs text-slate-100"
              />
              <Button
                type="submit"
                size="sm"
                disabled={chatMutation.isPending || draftMessage.trim().length === 0}
                className="bg-indigo-600 hover:bg-indigo-500 text-white shrink-0"
              >
                {chatMutation.isPending && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                {!chatMutation.isPending && (
                  <Send className="w-3.5 h-3.5" />
                )}
              </Button>
            </form>
          )}
        </div>
      )}

      {activeError && (
        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950/40 border border-red-800/60 rounded-md p-2.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{activeError}</span>
        </div>
      )}
    </div>
  );
}