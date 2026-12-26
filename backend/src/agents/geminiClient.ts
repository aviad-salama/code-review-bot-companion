import { GoogleGenAI } from '@google/genai';
import type { GenerateContentConfig, Schema } from '@google/genai';
import { PROGRESS_STATUS } from '../config/index.js';
import { createProgressEvent } from './progress.js';
import type { ProgressCallback } from './progress.js';

const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
] as const;

const PRIMARY_MODEL_TIMEOUT_MS = 60_000;
const FINAL_MODEL_TIMEOUT_MS = 75_000;
const OVERLOAD_RETRY_DELAYS_MS = [3000] as const;

export interface StructuredGenerationOptions {
  prompt: string;
  responseSchema: Schema;
  systemInstruction?: string;
  temperature?: number;
  onProgress?: ProgressCallback;
  abortSignal?: AbortSignal;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function getGenAiClient(apiKey: string): GoogleGenAI {
  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }

  cachedClient = new GoogleGenAI({ apiKey });
  cachedApiKey = apiKey;
  return cachedClient;
}

function createAbortError(message: string): Error {
  const error = new Error(message);
  error.name = 'AbortError';
  return error;
}

export interface StructuredGenerationResult {
  text: string;
  modelUsed: string;
}

interface FallbackState {
  models: string[];
  modelIndex: number;
  retryPass: number;
  allModelsOverloaded: boolean;
}

function getCandidateModels(): string[] {
  const candidates: string[] = [];

  if (process.env.GEMINI_MODEL) {
    candidates.push(process.env.GEMINI_MODEL);
  }

  for (const fallbackModel of DEFAULT_FALLBACK_MODELS) {
    candidates.push(fallbackModel);
  }

  return Array.from(new Set(candidates));
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message.slice(0, 240);
  }
  return String(error).slice(0, 240);
}

function summarizeErrorForUser(error: unknown): string {
  const lower = describeError(error).toLowerCase();
  if (lower.includes('timed out')) {
    return 'request timed out';
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded')) {
    return 'high server demand (503)';
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return 'rate limit reached (429)';
  }
  return describeError(error).slice(0, 120);
}

function isServiceOverloadError(error: unknown): boolean {
  const message = describeError(error).toLowerCase();
  if (message.includes('timed out')) {
    return false;
  }

  return (
    message.includes('503')
    || message.includes('unavailable')
    || message.includes('overloaded')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function withTimeout<T>(
  run: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  modelName: string,
  externalSignal?: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const controller = new AbortController();
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let handleExternalAbort: (() => void) | undefined;

    const finalize = (callback: () => void): void => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      if (externalSignal && handleExternalAbort) {
        externalSignal.removeEventListener('abort', handleExternalAbort);
      }
      callback();
    };

    handleExternalAbort = (): void => {
      controller.abort();
      finalize(() => {
        reject(createAbortError('Request aborted by client disconnect.'));
      });
    };

    timer = setTimeout(() => {
      const seconds = Math.round(timeoutMs / 1000);
      controller.abort();
      finalize(() => {
        reject(new Error(`Model ${modelName} timed out after ${seconds}s.`));
      });
    }, timeoutMs);

    if (externalSignal) {
      if (externalSignal.aborted) {
        handleExternalAbort();
        return;
      }
      externalSignal.addEventListener('abort', handleExternalAbort, { once: true });
    }

    run(controller.signal)
      .then((value) => {
        finalize(() => {
          resolve(value);
        });
      })
      .catch((err: unknown) => {
        finalize(() => {
          reject(err);
        });
      });
  });
}

function emitProgress(
  callback: ProgressCallback | undefined,
  message: string,
  status: (typeof PROGRESS_STATUS)[keyof typeof PROGRESS_STATUS],
  model?: string,
): void {
  if (callback) {
    callback(createProgressEvent(message, status, model));
  }
}

async function executeWithFallback(
  ai: GoogleGenAI,
  options: StructuredGenerationOptions,
  state: FallbackState,
): Promise<StructuredGenerationResult> {
  const modelName = state.models[state.modelIndex];
  if (!modelName) {
    throw new Error('All configured Gemini models failed to return a response.');
  }

  let temperature = 0.1;
  if (options.temperature !== undefined) {
    temperature = options.temperature;
  }

  const config: GenerateContentConfig = {
    temperature,
    responseMimeType: 'application/json',
    responseSchema: options.responseSchema,
  };

  if (options.systemInstruction) {
    config.systemInstruction = options.systemInstruction;
  }

  const hasNextModel = state.modelIndex + 1 < state.models.length;
  let timeoutMs = FINAL_MODEL_TIMEOUT_MS;
  if (hasNextModel) {
    timeoutMs = PRIMARY_MODEL_TIMEOUT_MS;
  }

  const timeoutSec = Math.round(timeoutMs / 1000);
  emitProgress(
    options.onProgress,
    `Querying ${modelName} (timeout: ${timeoutSec}s)...`,
    PROGRESS_STATUS.INFO,
    modelName,
  );

  const startedAt = Date.now();

  try {
    const response = await withTimeout(
      (signal) => ai.models.generateContent({
        model: modelName,
        contents: options.prompt,
        config: {
          ...config,
          abortSignal: signal,
        },
      }),
      timeoutMs,
      modelName,
      options.abortSignal,
    );
    const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);

    if (response.text) {
      console.log(`Model ${modelName} responded in ${elapsedSeconds}s.`);
      emitProgress(
        options.onProgress,
        `Model ${modelName} responded in ${elapsedSeconds}s.`,
        PROGRESS_STATUS.SUCCESS,
        modelName,
      );
      return {
        text: response.text,
        modelUsed: modelName,
      };
    }

    throw new Error(`Model ${modelName} returned an empty response.`);
  } catch (error) {
    const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    const reason = describeError(error);
    const shortReason = summarizeErrorForUser(error);

    if (options.abortSignal?.aborted) {
      throw error;
    }

    const overloadedNow = isServiceOverloadError(error);
    const allOverloadedSoFar = state.allModelsOverloaded && overloadedNow;

    if (hasNextModel) {
      const nextModel = state.models[state.modelIndex + 1];
      console.warn(
        `Model ${modelName} failed after ${elapsedSeconds}s (${reason}). `
        + `Falling back to ${nextModel}...`,
      );
      emitProgress(
        options.onProgress,
        `Model ${modelName} failed after ${elapsedSeconds}s (${shortReason}). `
        + `Switching to fallback model ${nextModel}...`,
        PROGRESS_STATUS.WARNING,
        modelName,
      );
      return executeWithFallback(ai, options, {
        models: state.models,
        modelIndex: state.modelIndex + 1,
        retryPass: state.retryPass,
        allModelsOverloaded: allOverloadedSoFar,
      });
    }

    const retryDelay = OVERLOAD_RETRY_DELAYS_MS[state.retryPass];
    if (allOverloadedSoFar && retryDelay !== undefined) {
      const nextPass = state.retryPass + 1;
      const delaySeconds = Math.round(retryDelay / 1000);
      console.warn(
        `All models returned temporary 503 overload (${reason}). `
        + `Retrying pass ${nextPass} in ${retryDelay}ms...`,
      );
      emitProgress(
        options.onProgress,
        `All models temporarily busy (${shortReason}). Retrying in ${delaySeconds}s...`,
        PROGRESS_STATUS.WARNING,
        modelName,
      );
      await sleep(retryDelay);
      return executeWithFallback(ai, options, {
        models: state.models,
        modelIndex: 0,
        retryPass: nextPass,
        allModelsOverloaded: true,
      });
    }

    console.error(`Final model ${modelName} failed after ${elapsedSeconds}s (${reason}).`);
    emitProgress(
      options.onProgress,
      `Final model ${modelName} failed after ${elapsedSeconds}s (${shortReason}).`,
      PROGRESS_STATUS.ERROR,
      modelName,
    );
    throw error;
  }
}

/**
 * Calls Gemini with structured JSON output, per-model timeouts, model fallback,
 * live progress updates, and a single backoff retry on temporary 503 overload.
 */
export async function generateStructuredJson(
  options: StructuredGenerationOptions,
): Promise<StructuredGenerationResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in backend environment variables.');
  }

  const ai = getGenAiClient(apiKey);
  const models = getCandidateModels();

  return executeWithFallback(ai, options, {
    models,
    modelIndex: 0,
    retryPass: 0,
    allModelsOverloaded: true,
  });
}