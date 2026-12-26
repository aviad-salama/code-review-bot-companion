import { Type } from '@google/genai';
import type { Schema } from '@google/genai';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { PROGRESS_STATUS } from '../../../src/config/index.js';
import type { AnalysisProgressEvent } from '../../../src/agents/progress.js';
import { generateStructuredJson } from '../../../src/agents/geminiClient.js';

const { generateContentMock, constructorSpy } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
  constructorSpy: vi.fn(),
}));

vi.mock('@google/genai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@google/genai')>();

  class MockGoogleGenAI {
    public models = {
      generateContent: generateContentMock,
    };

    constructor(config: { apiKey: string }) {
      constructorSpy(config);
    }
  }

  return {
    ...actual,
    GoogleGenAI: MockGoogleGenAI,
  };
});

const dummySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    ok: { type: Type.BOOLEAN },
  },
};

describe('generateStructuredJson', () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-api-key';
    delete process.env.GEMINI_MODEL;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }

    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
  });

  it('throws immediately when GEMINI_API_KEY is not configured', async () => {
    delete process.env.GEMINI_API_KEY;

    await expect(
      generateStructuredJson({ prompt: 'review', responseSchema: dummySchema }),
    ).rejects.toThrow('Missing GEMINI_API_KEY in backend environment variables.');
    expect(constructorSpy).not.toHaveBeenCalled();
  });

  it('returns structured text from the primary model and emits progress updates', async () => {
    process.env.GEMINI_MODEL = 'gemini-custom-primary';
    generateContentMock.mockResolvedValueOnce({ text: '{"ok":true}' });

    const events: AnalysisProgressEvent[] = [];
    const result = await generateStructuredJson({
      prompt: 'review this code',
      responseSchema: dummySchema,
      systemInstruction: 'Be strict.',
      temperature: 0.2,
      onProgress: (event) => {
        events.push(event);
      },
    });

    expect(constructorSpy).toHaveBeenCalledWith({ apiKey: 'test-api-key' });
    expect(result).toEqual({
      text: '{"ok":true}',
      modelUsed: 'gemini-custom-primary',
    });
    expect(events.map((event) => event.status)).toEqual([
      PROGRESS_STATUS.INFO,
      PROGRESS_STATUS.SUCCESS,
    ]);
  });

  it('falls back to the secondary model when the primary model returns empty text', async () => {
    generateContentMock
      .mockResolvedValueOnce({ text: '' })
      .mockResolvedValueOnce({ text: '{"ok":true}' });

    const events: AnalysisProgressEvent[] = [];
    const result = await generateStructuredJson({
      prompt: 'review',
      responseSchema: dummySchema,
      onProgress: (event) => {
        events.push(event);
      },
    });

    expect(result).toEqual({
      text: '{"ok":true}',
      modelUsed: 'gemini-3.8-flash',
    });
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(events.some((event) => event.status === PROGRESS_STATUS.WARNING)).toBe(true);
  });

  it('performs one backoff retry when all candidate models fail with 503 overload', async () => {
    vi.useFakeTimers();

    // Pass 0: both default models fail with 503 -> triggers 3s backoff retry.
    // Pass 1: primary model recovers and succeeds.
    generateContentMock
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockRejectedValueOnce(new Error('Model overloaded'))
      .mockResolvedValueOnce({ text: '{"ok":true}' });

    const pendingResult = generateStructuredJson({
      prompt: 'review',
      responseSchema: dummySchema,
    });

    await vi.advanceTimersByTimeAsync(3000);
    const result = await pendingResult;

    expect(result).toEqual({
      text: '{"ok":true}',
      modelUsed: 'gemini-3.5-flash-lite',
    });
    expect(generateContentMock).toHaveBeenCalledTimes(3);
  });

  it('does not perform backoff retry on non-overload errors such as 429 rate limits', async () => {
    generateContentMock
      .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'))
      .mockRejectedValueOnce(new Error('429 RESOURCE_EXHAUSTED'));

    const events: AnalysisProgressEvent[] = [];

    await expect(
      generateStructuredJson({
        prompt: 'review',
        responseSchema: dummySchema,
        onProgress: (event) => {
          events.push(event);
        },
      }),
    ).rejects.toThrow('429 RESOURCE_EXHAUSTED');

    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(events[events.length - 1]?.status).toBe(PROGRESS_STATUS.ERROR);
  });

  it('times out a hung primary model after 60s and falls back to the secondary model', async () => {
    vi.useFakeTimers();

    generateContentMock
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce({ text: '{"ok":true}' });

    const pendingResult = generateStructuredJson({
      prompt: 'review',
      responseSchema: dummySchema,
    });

    await vi.advanceTimersByTimeAsync(60_000);
    const result = await pendingResult;

    expect(result.modelUsed).toBe('gemini-3.8-flash');
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });

  it('aborts immediately without falling back when caller abortSignal is triggered', async () => {
    const controller = new AbortController();
    generateContentMock.mockImplementationOnce(
      () => new Promise(() => {}),
    );

    const pendingResult = generateStructuredJson({
      prompt: 'review',
      responseSchema: dummySchema,
      abortSignal: controller.signal,
    });

    controller.abort();

    await expect(pendingResult).rejects.toThrow('Request aborted by client disconnect.');
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });
});
