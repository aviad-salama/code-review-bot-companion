import { useCallback, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { CRITERION_STATUS } from '../../../config';
import type { CriterionStatus } from '../../../config';
import { useOverrideCriterion } from '../../../hooks';
import type { CriterionEvaluation, CriterionOverridePayload } from '../../../types';

interface CriterionOverrideFormProps {
  reviewId: string;
  evaluation: CriterionEvaluation;
  onSuccess: () => void;
  onCancel: () => void;
}

interface OverrideFormState {
  status: CriterionStatus;
  score: string;
  note: string;
}

function parseCriterionStatus(value: string): CriterionStatus | null {
  if (
    value === CRITERION_STATUS.PASSED
    || value === CRITERION_STATUS.NEEDS_FIX
    || value === CRITERION_STATUS.NOT_APPLICABLE
  ) {
    return value;
  }
  return null;
}

function buildInitialState(evaluation: CriterionEvaluation): OverrideFormState {
  let initialScore = '10';
  if (evaluation.score !== null) {
    initialScore = String(evaluation.score);
  }

  return {
    status: evaluation.status,
    score: initialScore,
    note: '',
  };
}

/** Inline form allowing the reviewer to override the bot verdict and score. */
export function CriterionOverrideForm({
  reviewId,
  evaluation,
  onSuccess,
  onCancel,
}: CriterionOverrideFormProps) {
  const [formState, setFormState] = useState<OverrideFormState>(
    () => buildInitialState(evaluation),
  );
  const overrideMutation = useOverrideCriterion();

  const handleStatusChange = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
    const parsedStatus = parseCriterionStatus(event.target.value);
    if (!parsedStatus) {
      return;
    }

    setFormState((prev) => {
      let nextScore = prev.score;
      if (parsedStatus === CRITERION_STATUS.PASSED) {
        nextScore = '10';
      }
      return {
        ...prev,
        status: parsedStatus,
        score: nextScore,
      };
    });
  }, []);

  const handleScoreChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const nextScore = event.target.value;
    setFormState((prev) => ({ ...prev, score: nextScore }));
  }, []);

  const handleNoteChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const nextNote = event.target.value;
    setFormState((prev) => ({ ...prev, note: nextNote }));
  }, []);

  const handleSubmit = useCallback((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (overrideMutation.isPending) {
      return;
    }

    let parsedScore: number | null = null;
    if (formState.status !== CRITERION_STATUS.NOT_APPLICABLE) {
      const numeric = Number(formState.score);
      if (!Number.isNaN(numeric)) {
        parsedScore = Math.max(0, Math.min(10, numeric));
      } else if (formState.status === CRITERION_STATUS.PASSED) {
        parsedScore = 10;
      } else {
        parsedScore = 7;
      }
    }

    const payload: CriterionOverridePayload = {
      status: formState.status,
      score: parsedScore,
    };

    const trimmedNote = formState.note.trim();
    if (trimmedNote.length > 0) {
      payload.note = trimmedNote;
    }

    overrideMutation.mutate(
      {
        reviewId,
        criterionId: evaluation.criterionId,
        payload,
      },
      { onSuccess },
    );
  }, [
    evaluation.criterionId,
    formState.note,
    formState.score,
    formState.status,
    onSuccess,
    overrideMutation,
    reviewId,
  ]);

  let errorMessage = '';
  if (overrideMutation.isError && overrideMutation.error instanceof Error) {
    errorMessage = overrideMutation.error.message;
  }

  return (
    <form
      onSubmit={handleSubmit}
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
            value={formState.status}
            onChange={handleStatusChange}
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
            value={formState.score}
            onChange={handleScoreChange}
            disabled={formState.status === CRITERION_STATUS.NOT_APPLICABLE}
            className="h-9 bg-slate-950 border-slate-700 text-xs text-slate-100"
          />
        </label>

        <label htmlFor={`note-${evaluation.criterionId}`} className="block space-y-1">
          <span className="block text-[11px] text-slate-400">Reason / Note (Optional)</span>
          <Input
            id={`note-${evaluation.criterionId}`}
            value={formState.note}
            onChange={handleNoteChange}
            placeholder="e.g. Intentional prototype trade-off"
            className="h-9 bg-slate-950 border-slate-700 text-xs text-slate-100"
          />
        </label>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950/40 border border-red-800/60 rounded-md p-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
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
  );
}