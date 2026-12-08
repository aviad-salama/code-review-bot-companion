import { useNavigate } from 'react-router-dom';
import { FolderUp } from 'lucide-react';
import { Button } from '../../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card';

/** Shows the dashboard and links to the current demo review workspace. */
export function DashboardPage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <Card className="bg-slate-900/60 border-slate-800 text-slate-100">
        <CardHeader>
          <CardTitle className="text-xl text-white">Start a New Code Review</CardTitle>
          <CardDescription className="text-slate-400">
            Upload a local project folder or link a GitHub / Colab repository to analyze it
            against the 13 quality criteria.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            type="button"
            onClick={() => navigate('/reviews/demo-session')}
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <FolderUp className="w-4 h-4 mr-2" />
            Preview Review Workspace
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
