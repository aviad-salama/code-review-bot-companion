import { QUALITY_CRITERIA } from '../../config/index.js';
import { generateStructuredJson } from '../geminiClient.js';
import type { NumberedSourceFile } from '../ingestion/index.js';
import {
  geminiInspectionApiSchema,
  geminiInspectionResponseSchema,
} from './schema.js';
import type { InspectionOutput } from './schema.js';
import { sanitizeInspectionEvaluations } from './validator.js';

function buildInspectionPrompt(files: NumberedSourceFile[]): string {
  const criteriaList = QUALITY_CRITERIA
    .map((c, idx) => `${idx + 1}. id="${c.id}" (${c.name}): ${c.description}`)
    .join('\n');

  const codebaseBundle = files
    .map((f) => `=== FILE: ${f.path} (${f.lineCount} lines) ===\n${f.numberedContent}`)
    .join('\n\n');

  return `You are an expert senior software engineer acting as a Code Review Companion.
Inspect the provided codebase carefully against ALL 13 quality criteria listed below.

Rubric (0-10 scale):
- 10: No issues found (status: "passed", findings: []).
- 8-9: Minor issues only (status: "needs_fix").
- 5-7: Moderate/major issues requiring improvement (status: "needs_fix").
- 1-4: Critical bugs, security vulnerabilities, or broken functionality (status: "needs_fix").
- 0: Completely broken or missing core implementation (status: "needs_fix").
- null: Criterion is genuinely not applicable to this codebase (status: "not_applicable", findings: []).

Rules:
1. Return an evaluation object for EVERY ONE of the 13 criterion IDs.
2. Each line in the files is prefixed with "<lineNumber> | ". Always cite the exact file path and accurate startLine/endLine numbers from those prefixes.
3. Highlight subtle issues and blind spots a human reviewer might miss, without inventing false positives.
4. Provide concrete, actionable fix suggestions for every finding.

13 Quality Criteria:
${criteriaList}

Codebase to Review:
${codebaseBundle}`;
}

/**
 * Runs the 13-criteria inspection against Gemini, validates the response with Zod,
 * and verifies all file paths and line ranges before returning results.
 */
export async function runCodeInspection(
  files: NumberedSourceFile[],
): Promise<InspectionOutput> {
  const prompt = buildInspectionPrompt(files);
  const generation = await generateStructuredJson({
    prompt,
    responseSchema: geminiInspectionApiSchema,
    temperature: 0.1,
  });

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(generation.text);
  } catch {
    throw new Error('Gemini returned malformed JSON during code inspection.');
  }

  const validation = geminiInspectionResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    throw new Error('Gemini inspection response did not match the expected schema.');
  }

  const evaluations = sanitizeInspectionEvaluations(validation.data.evaluations, files);

  return {
    evaluations,
    modelUsed: generation.modelUsed,
  };
}
