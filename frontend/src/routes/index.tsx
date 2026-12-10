import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/layout';
import { DashboardPage } from './dashboard';
import { ReviewPage } from './reviews';
import { SummaryPage } from './reviews/summary';

/** Maps application URLs to pages and redirects unknown paths to the dashboard. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/reviews">
          <Route path=":reviewId" element={<ReviewPage />} />
          <Route path=":reviewId/summary" element={<SummaryPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
