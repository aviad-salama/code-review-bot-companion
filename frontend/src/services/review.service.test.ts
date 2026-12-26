import { http, HttpResponse } from 'msw';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { CRITERION_STATUS, PROGRESS_STATUS } from '../config';
import { createMockFile, createMockReviewSession } from '../test/fixtures';
import { server } from '../test/mswServer';
import type { AnalysisProgressEvent } from '../types';
import {
  acceptBotVerdict,
  analyzeCodebase,
  fetchReviewSession,
  overrideCriterion,
  sendCriterionChat,
} from './review.service';

function createChunkedSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  let index = 0;

  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const nextChunk = chunks[index];
      if (nextChunk !== undefined) {
        index += 1;
        controller.enqueue(encoder.encode(nextChunk));
      } else {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
    },
  });
}

describe('review.service', () => {
  const sampleFile = {
    relativePath: 'demo/src/app.ts',
    file: createMockFile('app.ts', 'export const ok = true;', 'demo/src/app.ts'),
  };

  describe('analyzeCodebase', () => {
    it('parses chunked SSE progress frames and resolves the completed ReviewSession', async () => {
      const expectedSession = createMockReviewSession();
      const progressEvent: AnalysisProgressEvent = {
        message: 'Querying gemini-3.5-flash-lite...',
        status: PROGRESS_STATUS.INFO,
        timestamp: '2026-12-23T10:00:00.000Z',
        model: 'gemini-3.5-flash-lite',
      };

      const fullProgressFrame = `event: progress\ndata: ${JSON.stringify(progressEvent)}\n\n`;
      const fullCompleteFrame = `event: complete\ndata: ${JSON.stringify(expectedSession)}\n\n`;

      // Split mid-frame across chunks to exercise incremental buffer reassembly.
      const splitIndex = Math.floor(fullProgressFrame.length / 2);
      const chunks = [
        fullProgressFrame.slice(0, splitIndex),
        fullProgressFrame.slice(splitIndex) + fullCompleteFrame,
      ];

      // Stub fetch directly so chunks arrive incrementally across reader.read() calls.
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(createChunkedSseResponse(chunks));

      const receivedEvents: AnalysisProgressEvent[] = [];
      const result = await analyzeCodebase(
        'Demo App',
        [sampleFile],
        [],
        [],
        (event) => {
          receivedEvents.push(event);
        },
      );

      expect(receivedEvents).toEqual([progressEvent]);
      expect(result).toEqual(expectedSession);
    });

    it('rejects with the server message when an SSE error event is emitted', async () => {
      const errorFrame = 'event: error\ndata: {"error":"Gemini API rate limit reached."}\n\n';
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        createChunkedSseResponse([errorFrame]),
      );

      await expect(
        analyzeCodebase('Demo App', [sampleFile], [], []),
      ).rejects.toThrow('Gemini API rate limit reached.');
    });

    it('rejects cleanly when the SSE stream closes before sending a complete event', async () => {
      const progressOnly = 'event: progress\ndata: {"message":"Working","status":"info","timestamp":"2026-12-23T10:00:00Z"}\n\n';
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        createChunkedSseResponse([progressOnly]),
      );

      await expect(
        analyzeCodebase('Demo App', [sampleFile], [], []),
      ).rejects.toThrow('Analysis stream ended unexpectedly before returning results.');
    });

    it('supports JSON fallback responses and throws API error messages on non-OK status', async () => {
      const expectedSession = createMockReviewSession();
      server.use(
        http.post('/api/reviews/analyze', () => HttpResponse.json(expectedSession, { status: 201 })),
      );

      const jsonResult = await analyzeCodebase('Demo App', [sampleFile], [], []);
      expect(jsonResult).toEqual(expectedSession);

      server.use(
        http.post('/api/reviews/analyze', () => HttpResponse.json(
          { error: 'Please upload at least one source code file.' },
          { status: 400 },
        )),
      );

      await expect(
        analyzeCodebase('Demo App', [], [], []),
      ).rejects.toThrow('Please upload at least one source code file.');
    });
  });

  describe('session and criterion endpoints', () => {
    it('fetches, chats, accepts, and overrides a review session via REST endpoints', async () => {
      const session = createMockReviewSession();
      const updated = createMockReviewSession({ overallScore: 95 });

      server.use(
        http.get('/api/reviews/review-123', () => HttpResponse.json(session)),
        http.post('/api/reviews/review-123/criteria/security/chat', () => HttpResponse.json(updated)),
        http.post('/api/reviews/review-123/criteria/security/accept', () => HttpResponse.json(updated)),
        http.post('/api/reviews/review-123/criteria/security/override', () => HttpResponse.json(updated)),
      );

      expect(await fetchReviewSession('review-123')).toEqual(session);
      expect(await sendCriterionChat('review-123', 'security', 'Validated upstream')).toEqual(
        updated,
      );
      expect(await acceptBotVerdict('review-123', 'security')).toEqual(updated);
      expect(
        await overrideCriterion('review-123', 'security', {
          status: CRITERION_STATUS.PASSED,
          score: 10,
        }),
      ).toEqual(updated);
    });

    it('falls back to status-based error messages when the server returns non-JSON error body', async () => {
      server.use(
        http.get('/api/reviews/missing', () => new HttpResponse('Not Found', { status: 404 })),
      );

      await expect(fetchReviewSession('missing')).rejects.toThrow(
        'Failed to load review session (status 404)',
      );
    });
  });
});
