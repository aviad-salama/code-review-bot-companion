import { PROGRESS_STATUS } from '../../config/index.js';
import { generateStructuredJson } from '../geminiClient.js';
import type { NumberedSourceFile } from '../ingestion/index.js';
import { createProgressEvent } from '../progress.js';
import type { ProgressCallback } from '../progress.js';
import { INSPECTOR_SYSTEM_INSTRUCTION, buildInspectionPrompt } from './prompt.js';
import {
  geminiInspectionApiSchema,
  geminiInspectionResponseSchema,
} from './schema.js';
import type { InspectionOutput } from './schema.js';
import { sanitizeInspectionEvaluations } from './validator.js';

/**
 * Runs the 13-criteria inspection against Gemini, validates the 13-key response
 * with Zod, and verifies all file paths and line ranges before returning results.
 */
export async function runCodeInspection(
  files: NumberedSourceFile[],
  onProgress?: ProgressCallback,
  abortSignal?: AbortSignal,
): Promise<InspectionOutput> {
  const prompt = buildInspectionPrompt(files);
  const generationOptions: Parameters<typeof generateStructuredJson>[0] = {
    prompt,
    systemInstruction: INSPECTOR_SYSTEM_INSTRUCTION,
    responseSchema: geminiInspectionApiSchema,
    temperature: 0.1,
  };

  if (onProgress) {
    generationOptions.onProgress = onProgress;
  }

  if (abortSignal) {
    generationOptions.abortSignal = abortSignal;
  }

  const generation = await generateStructuredJson(generationOptions);

  if (onProgress) {
    onProgress(
      createProgressEvent(
        'Validating 13-criteria schema and verifying file/line citations...',
        PROGRESS_STATUS.INFO,
        generation.modelUsed,
      ),
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(generation.text);
  } catch {
    throw new Error('Gemini returned malformed JSON during code inspection.');
  }

  const validation = geminiInspectionResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    throw new Error('Gemini inspection response did not match the 13-criteria schema.');
  }

  const evaluations = sanitizeInspectionEvaluations(validation.data, files);

  return {
    evaluations,
    modelUsed: generation.modelUsed,
  };
}