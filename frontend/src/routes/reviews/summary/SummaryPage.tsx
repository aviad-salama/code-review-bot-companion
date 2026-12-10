import { useParams } from 'react-router-dom';
import { useReviewSession } from '../../../hooks';
import { ReviewSessionStatus } from '../components';
import {
  ActionItemsCard,
  CriteriaBreakdownCard,
  SummaryHeader,
} from './components';

/** Displays the updated 13-criteria summary report after interactive review discussions. */
export function SummaryPage() {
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
        loadingText="Loading final summary..."
        error={error}
      />
    );
  }

  return (
    <div className="space-y-6">
      <SummaryHeader session={session} />
      <ActionItemsCard session={session} />
      <CriteriaBreakdownCard session={session} />
    </div>
  );
}