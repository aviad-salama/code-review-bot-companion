import { Link, useLocation, useParams } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import type { ReactNode } from 'react';
import { useReviewSession } from '../../hooks';

const ROUTE_LABELS: Record<string, string> = {
  reviews: 'Reviews',
  summary: 'Final Summary',
};

/** Builds breadcrumb links from the current route path using readable project names. */
export function Breadcrumbs() {
  const { pathname } = useLocation();
  const { reviewId } = useParams();
  const { data: session } = useReviewSession(reviewId);
  const segments = pathname.split('/').filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
      <Link
        to="/"
        className="flex items-center gap-1 hover:text-slate-100 transition-colors"
      >
        <Home className="w-3.5 h-3.5" />
        <span>Dashboard</span>
      </Link>

      {segments.map((segment, index) => {
        const path = `/${segments.slice(0, index + 1).join('/')}`;
        const isLast = index === segments.length - 1;

        let label = ROUTE_LABELS[segment] ?? segment;
        if (reviewId && segment === reviewId) {
          if (session) {
            label = session.projectName;
          } else {
            label = 'Review Session';
          }
        }

        let breadcrumb: ReactNode;
        if (isLast) {
          breadcrumb = <span className="text-slate-100 font-medium">{label}</span>;
        } else if (segment === 'reviews') {
          breadcrumb = <span className="text-slate-400">{label}</span>;
        } else {
          breadcrumb = (
            <Link to={path} className="hover:text-slate-100 transition-colors">
              {label}
            </Link>
          );
        }

        return (
          <span key={path} className="flex items-center gap-2">
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
            {breadcrumb}
          </span>
        );
      })}
    </nav>
  );
}