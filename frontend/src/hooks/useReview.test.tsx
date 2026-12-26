import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { CRITERION_STATUS, QUERY_KEYS } from '../config';
import { createMockFile, createMockReviewSession } from '../test/fixtures';
import { server } from '../test/mswServer';
import { createQueryWrapper, createTestQueryClient } from '../test/renderWithProviders';
import {
  useAcceptBotVerdict,
  useAnalyzeCodebase,
  useOverrideCriterion,
  useReviewSession,
  useSendCriterionChat,
} from './useReview';

describe('useReview hooks', () => {
  it('stays disabled when reviewId is undefined and loads session when provided', async () => {
    const session = createMockReviewSession();
    server.use(
      http.get('/api/reviews/review-123', () => HttpResponse.json(session)),
    );

    const queryClient = createTestQueryClient();
    const disabledHook = renderHook(() => useReviewSession(undefined), {
      wrapper: createQueryWrapper(queryClient),
    });
    expect(disabledHook.result.current.fetchStatus).toBe('idle');

    const activeHook = renderHook(() => useReviewSession('review-123'), {
      wrapper: createQueryWrapper(queryClient),
    });

    await waitFor(() => {
      expect(activeHook.result.current.isSuccess).toBe(true);
    });
    expect(activeHook.result.current.data).toEqual(session);
  });

  it('populates and updates the React Query review cache on analyze, chat, accept, and override', async () => {
    const initial = createMockReviewSession({ overallScore: 80 });
    const afterChat = createMockReviewSession({ overallScore: 88 });
    const afterAccept = createMockReviewSession({ overallScore: 88 });
    const afterOverride = createMockReviewSession({ overallScore: 100 });

    server.use(
      http.post('/api/reviews/analyze', () => HttpResponse.json(initial, { status: 201 })),
      http.post('/api/reviews/review-123/criteria/security/chat', () => HttpResponse.json(afterChat)),
      http.post('/api/reviews/review-123/criteria/security/accept', () => HttpResponse.json(afterAccept)),
      http.post('/api/reviews/review-123/criteria/security/override', () => HttpResponse.json(afterOverride)),
    );

    const queryClient = createTestQueryClient();
    const wrapper = createQueryWrapper(queryClient);

    const analyzeHook = renderHook(() => useAnalyzeCodebase(), { wrapper });
    await act(async () => {
      await analyzeHook.result.current.mutateAsync({
        projectName: 'Demo App',
        files: [{ relativePath: 'demo/app.ts', file: createMockFile('app.ts', 'const a = 1;') }],
        filteredOutFiles: [],
        forceIncludePaths: [],
      });
    });
    expect(queryClient.getQueryData(QUERY_KEYS.review('review-123'))).toEqual(initial);

    const chatHook = renderHook(() => useSendCriterionChat(), { wrapper });
    await act(async () => {
      await chatHook.result.current.mutateAsync({
        reviewId: 'review-123',
        criterionId: 'security',
        message: 'Validated upstream.',
      });
    });
    expect(queryClient.getQueryData(QUERY_KEYS.review('review-123'))).toEqual(afterChat);

    const acceptHook = renderHook(() => useAcceptBotVerdict(), { wrapper });
    await act(async () => {
      await acceptHook.result.current.mutateAsync({
        reviewId: 'review-123',
        criterionId: 'security',
      });
    });
    expect(queryClient.getQueryData(QUERY_KEYS.review('review-123'))).toEqual(afterAccept);

    const overrideHook = renderHook(() => useOverrideCriterion(), { wrapper });
    await act(async () => {
      await overrideHook.result.current.mutateAsync({
        reviewId: 'review-123',
        criterionId: 'security',
        payload: { status: CRITERION_STATUS.PASSED, score: 10 },
      });
    });
    expect(queryClient.getQueryData(QUERY_KEYS.review('review-123'))).toEqual(afterOverride);
  });
});
