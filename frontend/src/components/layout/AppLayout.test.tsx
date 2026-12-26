import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/mswServer';
import { renderWithProviders } from '../../test/renderWithProviders';
import { AppLayout } from './AppLayout';

describe('AppLayout', () => {
  it('shows Backend Connected badge when GET /api/health succeeds', async () => {
    server.use(
      http.get('/api/health', () => HttpResponse.json({
        status: 'ok',
        service: 'Code Review Bot Companion API',
        timestamp: '2026-12-23T10:00:00.000Z',
      })),
    );

    renderWithProviders(
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<div>Dashboard Content</div>} />
        </Route>
      </Routes>,
    );

    expect(await screen.findByText('Backend Connected')).toBeInTheDocument();
    expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
  });

  it('shows Backend Offline badge when GET /api/health fails', async () => {
    server.use(
      http.get('/api/health', () => new HttpResponse(null, { status: 503 })),
    );

    renderWithProviders(
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<div>Dashboard Content</div>} />
        </Route>
      </Routes>,
    );

    expect(await screen.findByText('Backend Offline')).toBeInTheDocument();
  });
});
