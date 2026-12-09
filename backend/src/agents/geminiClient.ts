import { GoogleGenAI } from '@google/genai';
import type { GenerateContentConfig, Schema } from '@google/genai';

const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
] as const;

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

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: options.prompt,
      config,
    });

    if (response.text) {
      return {
        text: response.text,
        modelUsed: modelName,
      };
    }

    throw new Error(`Model ${modelName} returned an empty response.`);
  } catch (error) {
    if (index + 1 < models.length) {
      console.warn(`Model ${modelName} failed, falling back to ${models[index + 1]}...`);
      return executeWithFallback(ai, models, options, index + 1);
    }
    throw error;
  }
}

/**
 * Calls Gemini with structured JSON output and automatic fallback across
 * configured models when transient rate-limit or availability errors occur.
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