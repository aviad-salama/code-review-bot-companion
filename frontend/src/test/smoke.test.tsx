import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from './mswServer';

describe('Frontend test infrastructure smoke check', () => {
  it('renders a React element in jsdom and resolves jest-dom matchers', () => {
    render(<div>Code Review Bot Ready</div>);

    expect(screen.getByText('Code Review Bot Ready')).toBeInTheDocument();
  });

  it('intercepts HTTP requests through the shared MSW server', async () => {
    server.use(
      http.get('/api/health', () => HttpResponse.json({ status: 'ok' })),
    );

    const response = await fetch('/api/health');
    const data = (await response.json()) as { status: string };

    expect(response.ok).toBe(true);
    expect(data.status).toBe('ok');
  });
});
