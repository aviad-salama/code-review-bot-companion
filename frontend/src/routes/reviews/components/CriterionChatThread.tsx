import { useCallback, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  AlertCircle,
  Loader2,
  Lock,
  Send,
} from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { CHAT_ROLE } from '../../../config';
import { useSendCriterionChat } from '../../../hooks';
import type { ChatMessage } from '../../../types';

interface CriterionChatThreadProps {
  reviewId: string;
  criterionId: string;
  messages: ChatMessage[];
  exchangeCount: number;
  maxExchanges: number;
  isLocked: boolean;
}

/** Renders the per-criterion conversation history, turn counter, and message composer. */
export function CriterionChatThread({
  reviewId,
  criterionId,
  messages,
  exchangeCount,
  maxExchanges,
  isLocked,
}: CriterionChatThreadProps) {
  const [draftMessage, setDraftMessage] = useState('');
  const chatMutation = useSendCriterionChat();

  const handleDraftChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDraftMessage(event.target.value);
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
        criterionId,
        message: trimmed,
      },
      {
        onSuccess: () => {
          setDraftMessage('');
        },
      },
    );
  }, [chatMutation, criterionId, draftMessage, isLocked, reviewId]);

  let errorMessage = '';
  if (chatMutation.isError && chatMutation.error instanceof Error) {
    errorMessage = chatMutation.error.message;
  }

  return (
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

      {errorMessage && (
        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950/40 border border-red-800/60 rounded-md p-2.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}