import { Link, useParams } from 'react-router-dom';
import { Button } from '../../../components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card';

/** Shows the placeholder summary page for the review selected by the URL. */
export function SummaryPage() {
  const { reviewId } = useParams();

  return (
    <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg text-white">
          Final Summary: {reviewId}
        </CardTitle>
        <Button asChild variant="outline" className="border-slate-700 text-slate-200">
          <Link to={`/reviews/${reviewId}`}>Back to Criteria</Link>
        </Button>
      </CardHeader>
      <CardContent className="text-sm text-slate-400">
        Updated 13-criteria summary and before/after quality score comparison will render here.
      </CardContent>
    </Card>
  );
}
