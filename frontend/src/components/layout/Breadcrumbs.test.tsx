import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { createMockReviewSession } from '../../test/fixtures';
import { server } from '../../test/mswServer';
import { renderWithProviders } from '../../test/renderWithProviders';
import { Breadcrumbs } from './Breadcrumbs';

describe('Breadcrumbs', () => {
  it('renders only Dashboard link on the root route', () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<Breadcrumbs />} />
      </Routes>,
      { initialEntries: ['/'] },
    );

    expect(screen.getByRole('link', { name: /dashboard/i })).toHaveAttribute('href', '/');
    expect(screen.queryByText('Reviews')).not.toBeInTheDocument();
  });

  it('renders readable project name and summary link on nested review routes', async () => {
    const session = createMockReviewSession({ id: 'review-42', projectName: 'Alpha API' });
    server.use(
      http.get('/api/reviews/review-42', () => HttpResponse.json(session)),
    );

    renderWithProviders(
      <Routes>
        <Route path="/reviews/:reviewId/summary" element={<Breadcrumbs />} />
      </Routes>,
      { initialEntries: ['/reviews/review-42/summary'] },
    );

    expect(await screen.findByRole('link', { name: 'Alpha API' })).toHaveAttribute(
      'href',
      '/reviews/review-42',
    );
    expect(screen.getByText('Reviews')).toBeInTheDocument();
    expect(screen.getByText('Final Summary')).toBeInTheDocument();
  });

  it('falls back to Review Session label before session data loads', () => {
    server.use(
      http.get('/api/reviews/pending-id', () => new Promise(() => {})),
    );

    renderWithProviders(
      <Routes>
        <Route path="/reviews/:reviewId" element={<Breadcrumbs />} />
      </Routes>,
      { initialEntries: ['/reviews/pending-id'] },
    );

    expect(screen.getByText('Review Session')).toBeInTheDocument();
  });
});
