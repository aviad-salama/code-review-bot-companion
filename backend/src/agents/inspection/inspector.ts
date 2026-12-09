import { QUALITY_CRITERIA } from '../../config/index.js';
import { generateStructuredJson } from '../geminiClient.js';
import type { NumberedSourceFile } from '../ingestion/index.js';
import {
  geminiInspectionApiSchema,
  geminiInspectionResponseSchema,
} from './schema.js';
import type { InspectionOutput } from './schema.js';
import { sanitizeInspectionEvaluations } from './validator.js';

const INSPECTOR_SYSTEM_INSTRUCTION = `You are a rigorous, skeptical Staff Software Engineer acting as a Code Review Companion.
Your core value is catching subtle bugs, security flaws, architectural drift, and blind spots that a human reviewer might miss.

Never rubber-stamp ("LGTM") a multi-file repository with blanket 10/10 scores.
In real-world projects, a score of 10/10 is rare and strictly reserved for production-hardened code with zero meaningful flaws in that criterion.
At the same time, every finding MUST be grounded in the exact code provided — never fabricate files, symbols, or line numbers.`;

function buildInspectionPrompt(files: NumberedSourceFile[]): string {
  const criteriaList = QUALITY_CRITERIA
    .map((c, idx) => `${idx + 1}. id="${c.id}" (${c.name}): ${c.description}`)
    .join('\n');

  const codebaseBundle = files
    .map((f) => `=== FILE: ${f.path} (${f.lineCount} lines) ===\n${f.numberedContent}`)
    .join('\n\n');

  return `Perform a thorough, line-by-line code review of the provided codebase against ALL 13 quality criteria below.

Strict Scoring Rubric (0-10 scale):
- 10: Exceptional, production-hardened perfection with zero meaningful improvements needed (status: "passed", findings: []). Use sparingly.
- 8-9: Good overall, but has minor flaws, edge cases, hardcoded defaults, code duplication, or maintainability gaps (status: "needs_fix", include concrete findings).
- 5-7: Moderate/major issues requiring concrete fixes before production (status: "needs_fix", include concrete findings).
- 1-4: Critical bugs, security vulnerabilities, data loss risks, or broken functionality (status: "needs_fix", include concrete findings).
- 0: Missing or completely broken core implementation (status: "needs_fix", include concrete findings).
- null: Criterion genuinely does not apply to this codebase (status: "not_applicable", findings: []).

Audit Checklist (actively verify across ALL files, including early, middle, and late files):
- Security: hardcoded credentials/defaults/IPs, missing auth/rate limits, unvalidated inputs, unsafe deserialization, CORS wildcards, secret leaks in logs.
- Bugs & Error Handling: unhandled exceptions (e.g., decoding, JSON parsing, network timeouts), broad catch-all blocks swallowing errors, race conditions, null/undefined dereferences, off-by-one errors.
- Modularity & Simplicity: duplicate modules or copy-pasted files across directories, god files/functions, tight coupling, dead code.
- Efficiency & Performance: blocking I/O in async paths, unbounded caches/queues, redundant API/DB calls, missing timeouts or cleanup.
- Testing, Readability, Documentation, Usability & Ethics: untested failure paths, missing assertions, unclear error UX, undocumented operational assumptions, unguarded AI/automation actions.

Output Rules:
1. Return an evaluation object for EVERY ONE of the 13 criterion IDs using the exact ID strings listed below.
2. Every file starts with "=== FILE: <exactPath> ===" and every line is prefixed with "<lineNumber> | ". Copy the EXACT <exactPath> and accurate startLine/endLine numbers for every finding.
3. Whenever status is "needs_fix", provide at least 1 specific finding (up to 4 most impactful findings per criterion) with concrete, actionable fix suggestions.
4. Only set status to "passed" (score 10, findings: []) if you genuinely verified the codebase and found no meaningful issue for that criterion.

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
    systemInstruction: INSPECTOR_SYSTEM_INSTRUCTION,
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