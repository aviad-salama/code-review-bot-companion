import { Link } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';

interface ReviewSessionStatusProps {
  isLoading: boolean;
  loadingText: string;
  error: unknown;
}

/** Renders the shared loading spinner or error card for review session pages. */
export function ReviewSessionStatus({
  isLoading,
  loadingText,
  error,
}: ReviewSessionStatusProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-300 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
        <span>{loadingText}</span>
      </div>
    );
  }

  let message = 'Review session not found.';
  if (error instanceof Error) {
    message = error.message;
  }

  return (
    <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
      <CardContent className="p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
        <Button asChild variant="outline" className="border-slate-700 text-slate-200">
          <Link to="/">Back to Dashboard</Link>
        </Button>
      </CardContent>
    </Card>
  );
}