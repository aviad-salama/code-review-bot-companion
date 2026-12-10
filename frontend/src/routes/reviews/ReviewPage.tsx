import { useParams } from 'react-router-dom';
import { useReviewSession } from '../../hooks';
import {
  CriterionCard,
  ReviewSessionStatus,
  ScoreHeader,
} from './components';

/** Displays the 13-criteria review results and per-criterion interactive discussions. */
export function ReviewPage() {
  const { reviewId } = useParams();
  const {
    data: session,
    isLoading,
    isError,
    error,
  } = useReviewSession(reviewId);

  if (isLoading || isError || !session) {
    return (
      <ReviewSessionStatus
        isLoading={isLoading}
        loadingText="Loading review results..."
        error={error}
      />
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