import { Link, useParams } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { useReviewSession } from '../../hooks';
import { CriterionCard, ScoreHeader } from './components';

/** Displays the 13-criteria review results and per-criterion interactive discussions. */
export function ReviewPage() {
  const { reviewId } = useParams();
  const {
    data: session,
    isLoading,
    isError,
    error,
  } = useReviewSession(reviewId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-300 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
        <span>Loading review results...</span>
      </div>
    );
  }

  if (isError || !session) {
    let message = 'Review session not found.';
    if (error instanceof Error) {
      message = error.message;
    }

    return (
      <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
        <CardContent className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-red-400 text-sm">
            <AlertCircle className="w-4 h-4" />
            <span>{message}</span>
          </div>
          <Button asChild variant="outline" className="border-slate-700 text-slate-200">
            <Link to="/">Back to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <ScoreHeader session={session} />

      <div className="space-y-4">
        {session.evaluations.map((evaluation, index) => (
          <CriterionCard
            key={evaluation.criterionId}
            reviewId={session.id}
            evaluation={evaluation}
            discussion={session.discussions[evaluation.criterionId]}
            index={index}
          />
        ))}
      </div>
    </div>
  );
}