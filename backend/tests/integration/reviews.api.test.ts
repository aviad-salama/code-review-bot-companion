import request from 'supertest';
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  CRITERION_ID,
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  FILTER_REASON,
  FINDING_SEVERITY,
} from '../../src/config/index.js';
import type { RawDebateResponse } from '../../src/agents/debate/schema.js';
import { createApp } from '../../src/createApp.js';
import { clearReviewRecords } from '../../src/repositories/index.js';
import type { ReviewSession } from '../../src/repositories/index.js';
import { createRawInspectionResponse } from '../fixtures/reviewFixtures.js';

const { generateStructuredJsonMock } = vi.hoisted(() => ({
  generateStructuredJsonMock: vi.fn(),
}));

// Stub only the external Gemini boundary so routes, Multer, Zod, service, and agents run live.
vi.mock('../../src/agents/geminiClient.js', () => ({
  generateStructuredJson: generateStructuredJsonMock,
}));

interface ParsedSseEvent {
  event: string;
  data: unknown;
}

function parseSseBody(rawBody: string): ParsedSseEvent[] {
  const blocks = rawBody
    .replace(/\r\n/g, '\n')
    .split('\n\n')
    .filter((block) => block.trim().length > 0);

  const parsedEvents: ParsedSseEvent[] = [];

  for (const block of blocks) {
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length > 0) {
      parsedEvents.push({
        event: eventName,
        data: JSON.parse(dataLines.join('\n')) as unknown,
      });
    }
  }

  return parsedEvents;
}

describe('Reviews API integration', () => {
  const app = createApp();

  beforeEach(() => {
    clearReviewRecords();
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  function mockInspectionSuccess() {
    const rawInspection = createRawInspectionResponse({
      [CRITERION_ID.SECURITY]: {
        score: 6,
        status: CRITERION_STATUS.NEEDS_FIX,
        summary: 'Input validation is missing on the route handler.',
        findings: [
          {
            file: 'demo/src/index.ts',
            startLine: 1,
            endLine: 2,
            severity: FINDING_SEVERITY.MAJOR,
            explanation: 'Unsanitized input passed directly to query.',
            suggestion: 'Validate request payload with Zod.',
          },
        ],
      },
    });

    generateStructuredJsonMock.mockResolvedValueOnce({
      text: JSON.stringify(rawInspection),
      modelUsed: 'gemini-3.5-flash-lite',
    });
  }

  async function createSampleSessionViaApi(): Promise<ReviewSession> {
    mockInspectionSuccess();

    const response = await request(app)
      .post('/api/reviews/analyze')
      .field('projectName', 'Sample API')
      .field('paths', 'demo/src/index.ts')
      .attach('files', Buffer.from('export const run = () => 1;\nexport const two = 2;'), 'index.ts');

    expect(response.status).toBe(201);
    return response.body as ReviewSession;
  }

  describe('POST /api/reviews/analyze', () => {
    it('returns 201 with a full 13-criteria session in JSON mode and supports forceIncludePaths', async () => {
      mockInspectionSuccess();

      const clientFiltered = JSON.stringify([
        {
          path: 'demo/node_modules/',
          reason: FILTER_REASON.IGNORED_DIRECTORY,
          detail: 'Ignored dependency directory (10 files)',
        },
      ]);
      const forceInclude = JSON.stringify(['demo/src/theme.css']);

      const response = await request(app)
        .post('/api/reviews/analyze')
        .field('projectName', '  Code Review Demo  ')
        .field('filteredOutFiles', clientFiltered)
        .field('forceIncludePaths', forceInclude)
        .field('paths', 'demo/src/index.ts')
        .field('paths', 'demo/src/theme.css')
        .attach('files', Buffer.from('const a = 1;\nconst b = 2;'), 'index.ts')
        .attach('files', Buffer.from('.btn { color: red; }'), 'theme.css');

      expect(response.status).toBe(201);

      const session = response.body as ReviewSession;
      expect(session.projectName).toBe('Code Review Demo');
      expect(session.analyzedFilesCount).toBe(2);
      expect(session.analyzedFilePaths).toEqual(['demo/src/index.ts', 'demo/src/theme.css']);
      expect(session.evaluations).toHaveLength(13);
      expect(session.overallScore).toBe(95.2);
      expect(session.filteredOutFiles).toHaveLength(1);
    });

    it('defaults projectName to Uploaded Project when omitted', async () => {
      mockInspectionSuccess();

      const response = await request(app)
        .post('/api/reviews/analyze')
        .field('paths', 'demo/src/index.ts')
        .attach('files', Buffer.from('export const ok = true;\nexport const two = 2;'), 'index.ts');

      expect(response.status).toBe(201);
      expect((response.body as ReviewSession).projectName).toBe('Uploaded Project');
    });

    it('streams SSE progress and complete events when Accept: text/event-stream is sent', async () => {
      mockInspectionSuccess();

      const response = await request(app)
        .post('/api/reviews/analyze')
        .set('Accept', 'text/event-stream')
        .field('projectName', 'SSE Project')
        .field('paths', 'demo/src/index.ts')
        .attach('files', Buffer.from('export const a = 1;\nexport const b = 2;'), 'index.ts');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');

      const events = parseSseBody(response.text);
      const progressEvents = events.filter((item) => item.event === 'progress');
      const completeEvent = events.find((item) => item.event === 'complete');

      expect(progressEvents.length).toBeGreaterThanOrEqual(3);
      expect(completeEvent).toBeDefined();

      const completedSession = completeEvent?.data as ReviewSession;
      expect(completedSession.projectName).toBe('SSE Project');
      expect(completedSession.evaluations).toHaveLength(13);
    });

    it('emits an SSE error event if Gemini fails after streaming headers are flushed', async () => {
      generateStructuredJsonMock.mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'));

      const response = await request(app)
        .post('/api/reviews/analyze')
        .set('Accept', 'text/event-stream')
        .field('paths', 'demo/src/index.ts')
        .attach('files', Buffer.from('export const a = 1;'), 'index.ts');

      expect(response.status).toBe(200);

      const events = parseSseBody(response.text);
      const errorEvent = events.find((item) => item.event === 'error');
      expect(errorEvent?.data).toEqual({
        error: 'Gemini API rate limit reached. Please wait 30–60 seconds and try again.',
      });
    });

    it('returns 400 when no files are uploaded, all files are unsupported, or Multer rejects field', async () => {
      const noFilesRes = await request(app)
        .post('/api/reviews/analyze')
        .field('projectName', 'Empty');
      expect(noFilesRes.status).toBe(400);
      expect(noFilesRes.body).toEqual({
        error: 'Please upload at least one source code file.',
      });

      const unsupportedRes = await request(app)
        .post('/api/reviews/analyze')
        .attach('files', Buffer.from('fake-png'), 'logo.png');
      expect(unsupportedRes.status).toBe(400);
      expect(unsupportedRes.body).toEqual({
        error: 'No supported source code files found in the uploaded folder.',
      });

      // Uploading under an unexpected multipart field name triggers MulterError -> 400 JSON.
      const wrongFieldRes = await request(app)
        .post('/api/reviews/analyze')
        .attach('unexpectedField', Buffer.from('const x = 1;'), 'app.ts');
      expect(wrongFieldRes.status).toBe(400);
      expect(wrongFieldRes.body.error).toContain('LIMIT_UNEXPECTED_FILE');
    });
  });

  describe('GET /api/reviews/:reviewId', () => {
    it('retrieves an existing review session and returns 404 for unknown IDs', async () => {
      const created = await createSampleSessionViaApi();

      const foundRes = await request(app).get(`/api/reviews/${created.id}`);
      expect(foundRes.status).toBe(200);
      expect(foundRes.body).toEqual(created);

      const missingRes = await request(app).get('/api/reviews/nonexistent-session-id');
      expect(missingRes.status).toBe(404);
      expect(missingRes.body).toEqual({ error: 'Review session not found.' });
    });
  });

  describe('Criterion discussion, accept, and override endpoints', () => {
    it('processes a chat turn, updates overall score, and rejects blank messages', async () => {
      const created = await createSampleSessionViaApi();

      const blankRes = await request(app)
        .post(`/api/reviews/${created.id}/criteria/${CRITERION_ID.SECURITY}/chat`)
        .send({ message: '   ' });
      expect(blankRes.status).toBe(400);

      const debatePayload: RawDebateResponse = {
        reply: 'Verified upstream middleware validation; marking criterion as passed.',
        decision: DEBATE_OUTCOME.CONSENSUS_UPDATED,
        shouldUpdateEvaluation: true,
        updatedScore: 10,
        updatedStatus: CRITERION_STATUS.PASSED,
        updatedSummary: 'Validation is handled upstream.',
        updatedFindings: [],
      };

      generateStructuredJsonMock.mockResolvedValueOnce({
        text: JSON.stringify(debatePayload),
        modelUsed: 'gemini-3.5-flash-lite',
      });

      const chatRes = await request(app)
        .post(`/api/reviews/${created.id}/criteria/${CRITERION_ID.SECURITY}/chat`)
        .send({ message: 'Middleware validates every request before this handler.' });

      expect(chatRes.status).toBe(200);

      const updated = chatRes.body as ReviewSession;
      expect(updated.overallScore).toBe(100);
      expect(updated.discussions[CRITERION_ID.SECURITY]?.messages).toHaveLength(2);
      expect(updated.discussions[CRITERION_ID.SECURITY]?.outcome).toBe(
        DEBATE_OUTCOME.CONSENSUS_UPDATED,
      );
    });

    it('accepts the bot verdict, locks the discussion, and blocks subsequent chat turns', async () => {
      const created = await createSampleSessionViaApi();

      const acceptRes = await request(app)
        .post(`/api/reviews/${created.id}/criteria/${CRITERION_ID.SECURITY}/accept`);

      expect(acceptRes.status).toBe(200);
      const accepted = acceptRes.body as ReviewSession;
      expect(accepted.discussions[CRITERION_ID.SECURITY]?.outcome).toBe(
        DEBATE_OUTCOME.CONSENSUS_KEPT,
      );
      expect(accepted.discussions[CRITERION_ID.SECURITY]?.isLocked).toBe(true);

      const blockedChatRes = await request(app)
        .post(`/api/reviews/${created.id}/criteria/${CRITERION_ID.SECURITY}/chat`)
        .send({ message: 'Can we reopen this?' });

      expect(blockedChatRes.status).toBe(400);
      expect(blockedChatRes.body.error).toContain('locked');
    });

    it('applies manual reviewer override and rejects invalid override payloads', async () => {
      const created = await createSampleSessionViaApi();

      const invalidRes = await request(app)
        .post(`/api/reviews/${created.id}/criteria/${CRITERION_ID.SECURITY}/override`)
        .send({ status: CRITERION_STATUS.PASSED, score: 15 });
      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body).toEqual({ error: 'Invalid override payload.' });

      const overrideRes = await request(app)
        .post(`/api/reviews/${created.id}/criteria/${CRITERION_ID.SECURITY}/override`)
        .send({
          status: CRITERION_STATUS.PASSED,
          score: 10,
          note: 'Accepted risk for prototype phase.',
        });

      expect(overrideRes.status).toBe(200);

      const overridden = overrideRes.body as ReviewSession;
      expect(overridden.overallScore).toBe(100);
      expect(overridden.discussions[CRITERION_ID.SECURITY]?.outcome).toBe(
        DEBATE_OUTCOME.REVIEWER_OVERRIDDEN,
      );
      expect(overridden.discussions[CRITERION_ID.SECURITY]?.overrideNote).toBe(
        'Accepted risk for prototype phase.',
      );
    });
  });
});
