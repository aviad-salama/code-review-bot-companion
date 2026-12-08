import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';

/** Shows the placeholder workspace for the review selected by the URL. */
export function ReviewPage() {
  const { reviewId } = useParams();

  return (
    <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg text-white">
          Review Session: {reviewId}
        </CardTitle>
        <Button asChild variant="outline" className="border-slate-700 text-slate-200">
          <Link to={`/reviews/${reviewId}/summary`}>Go to Summary</Link>
        </Button>
      </CardHeader>
      <CardContent className="text-sm text-slate-400">
        The 13 quality criteria findings, file/line references, and debate chat will render here.
      </CardContent>
    </Card>
  );
}
