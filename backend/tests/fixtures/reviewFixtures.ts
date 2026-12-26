import {
  CRITERION_STATUS,
  QUALITY_CRITERIA,
} from '../../src/config/index.js';
import type { CriterionId } from '../../src/config/index.js';
import type {
  CriterionEvaluation,
  GeminiInspectionResponse,
  NumberedSourceFile,
  RawCriterionEvaluation,
} from '../../src/agents/index.js';

/** Builds a numbered source file fixture with accurate line count and line prefixes. */
export function createNumberedFile(path: string, lines: string[]): NumberedSourceFile {
  const numberedContent = lines
    .map((line, index) => `${index + 1} | ${line}`)
    .join('\n');

  return {
    path,
    lineCount: lines.length,
    numberedContent,
  };
}

/** Builds a single CriterionEvaluation with sensible defaults and optional overrides. */
export function createCriterionEvaluation(
  criterionId: CriterionId,
  overrides: Partial<CriterionEvaluation> = {},
): CriterionEvaluation {
  const definition = QUALITY_CRITERIA.find((item) => item.id === criterionId);
  if (!definition) {
    throw new Error(`Unknown criterion ID in test fixture: ${criterionId}`);
  }

  return {
    criterionId: definition.id,
    criterionName: definition.name,
    weight: definition.weight,
    score: 10,
    status: CRITERION_STATUS.PASSED,
    summary: `${definition.name} meets quality standards.`,
    findings: [],
    ...overrides,
  };
}

/** Builds a full 13-criteria evaluation array with per-criterion overrides. */
export function createAllCriterionEvaluations(
  overridesById: Partial<Record<CriterionId, Partial<CriterionEvaluation>>> = {},
): CriterionEvaluation[] {
  return QUALITY_CRITERIA.map((criterion) => {
    const custom = overridesById[criterion.id];
    return createCriterionEvaluation(criterion.id, custom);
  });
}

/** Builds a valid 13-key raw Gemini inspection payload for validator and inspector tests. */
export function createRawInspectionResponse(
  overridesById: Partial<Record<CriterionId, Partial<RawCriterionEvaluation>>> = {},
): GeminiInspectionResponse {
  const entries: Partial<GeminiInspectionResponse> = {};

  for (const criterion of QUALITY_CRITERIA) {
    const base: RawCriterionEvaluation = {
      score: 10,
      status: CRITERION_STATUS.PASSED,
      summary: `${criterion.name} looks solid.`,
      findings: [],
    };
    const custom = overridesById[criterion.id];
    if (custom) {
      entries[criterion.id] = {
        ...base,
        ...custom,
      };
    } else {
      entries[criterion.id] = base;
    }
  }

  return entries as GeminiInspectionResponse;
}
