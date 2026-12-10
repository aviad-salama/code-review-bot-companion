import { GoogleGenAI } from '@google/genai';
import type { GenerateContentConfig, Schema } from '@google/genai';

const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
] as const;

const PRIMARY_MODEL_TIMEOUT_MS = 35_000;
const FINAL_MODEL_TIMEOUT_MS = 45_000;
const TRANSIENT_RETRY_DELAYS_MS = [2000, 4000] as const;

export interface StructuredGenerationOptions {
  prompt: string;
  responseSchema: Schema;
  systemInstruction?: string;
  temperature?: number;
}

export interface StructuredGenerationResult {
  text: string;
  modelUsed: string;
}

interface FallbackState {
  models: string[];
  modelIndex: number;
  retryPass: number;
  sawTransientError: boolean;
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

function isTransientApiError(error: unknown): boolean {
  const message = describeError(error).toLowerCase();
  if (message.includes('timed out')) {
    return false;
  }

  return (
    message.includes('503')
    || message.includes('unavailable')
    || message.includes('overloaded')
    || message.includes('429')
    || message.includes('resource_exhausted')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  modelName: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const seconds = Math.round(timeoutMs / 1000);
      reject(new Error(`Model ${modelName} timed out after ${seconds}s.`));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((err: unknown) => {
        clearTimeout(timer);
        reject(err);
      });
  });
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

  const startedAt = Date.now();

  try {
    const requestPromise = ai.models.generateContent({
      model: modelName,
      contents: options.prompt,
      config,
    });

    const response = await withTimeout(requestPromise, timeoutMs, modelName);
    const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);

    if (response.text) {
      console.log(`Model ${modelName} responded in ${elapsedSeconds}s.`);
      return {
        text: response.text,
        modelUsed: modelName,
      };
    }

    throw new Error(`Model ${modelName} returned an empty response.`);
  } catch (error) {
    const elapsedSeconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    const reason = describeError(error);
    const transientNow = isTransientApiError(error);
    const sawTransient = state.sawTransientError || transientNow;

    if (hasNextModel) {
      const nextModel = state.models[state.modelIndex + 1];
      console.warn(
        `Model ${modelName} failed after ${elapsedSeconds}s (${reason}). `
        + `Falling back to ${nextModel}...`,
      );
      return executeWithFallback(ai, options, {
        models: state.models,
        modelIndex: state.modelIndex + 1,
        retryPass: state.retryPass,
        sawTransientError: sawTransient,
      });
    }

    const retryDelay = TRANSIENT_RETRY_DELAYS_MS[state.retryPass];
    if (sawTransient && retryDelay !== undefined) {
      const nextPass = state.retryPass + 1;
      console.warn(
        `All models returned transient busy errors (${reason}). `
        + `Retrying pass ${nextPass} in ${retryDelay}ms...`,
      );
      await sleep(retryDelay);
      return executeWithFallback(ai, options, {
        models: state.models,
        modelIndex: 0,
        retryPass: nextPass,
        sawTransientError: false,
      });
    }

    console.error(`Final model ${modelName} failed after ${elapsedSeconds}s (${reason}).`);
    throw error;
  }
}

/**
 * Calls Gemini with structured JSON output, per-model timeouts, model fallback,
 * and short backoff retries when Google APIs report transient 503/429 overload.
 */
export async function generateStructuredJson(
  options: StructuredGenerationOptions,
): Promise<StructuredGenerationResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in backend environment variables.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = getCandidateModels();

  return executeWithFallback(ai, options, {
    models,
    modelIndex: 0,
    retryPass: 0,
    sawTransientError: false,
  });
}