import { GoogleGenAI } from '@google/genai';
import type { GenerateContentConfig, Schema } from '@google/genai';

const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
] as const;

const PRIMARY_MODEL_TIMEOUT_MS = 40_000;
const FINAL_MODEL_TIMEOUT_MS = 60_000;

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
  models: string[],
  options: StructuredGenerationOptions,
  index = 0,
): Promise<StructuredGenerationResult> {
  const modelName = models[index];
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

  const hasFallback = index + 1 < models.length;
  let timeoutMs = FINAL_MODEL_TIMEOUT_MS;
  if (hasFallback) {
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

    if (hasFallback) {
      console.warn(
        `Model ${modelName} failed after ${elapsedSeconds}s (${reason}). Falling back to ${models[index + 1]}...`,
      );
      return executeWithFallback(ai, models, options, index + 1);
    }

    console.error(`Final model ${modelName} failed after ${elapsedSeconds}s (${reason}).`);
    throw error;
  }
}

/**
 * Calls Gemini with structured JSON output, per-model timeouts, and automatic
 * fallback across configured models when transient errors occur.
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

  return executeWithFallback(ai, models, options);
}