import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/mswServer';
import { createQueryWrapper, createTestQueryClient } from '../test/renderWithProviders';
import { useHealthCheck } from './useHealthCheck';

describe('useHealthCheck', () => {
  it('resolves health payload when GET /api/health succeeds', async () => {
    server.use(
      http.get('/api/health', () => HttpResponse.json({
        status: 'ok',
        service: 'Code Review Bot Companion API',
        timestamp: '2026-12-23T10:00:00.000Z',
      })),
    );

    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useHealthCheck(), {
      wrapper: createQueryWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.status).toBe('ok');
  });

  it('surfaces an error when GET /api/health returns 503', async () => {
    server.use(
      http.get('/api/health', () => new HttpResponse(null, { status: 503 })),
    );

    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useHealthCheck(), {
      wrapper: createQueryWrapper(queryClient),
    });

    // useHealthCheck configures retry: 1, so waitFor lets both attempts finish cleanly.
    await waitFor(
      () => {
        expect(result.current.isError).toBe(true);
      },
      { timeout: 5000 },
    );

    expect(result.current.error?.message).toBe('Health check failed with status 503');
  });
});
