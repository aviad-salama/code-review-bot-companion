import { Type } from '@google/genai';
import type { Schema } from '@google/genai';
import { z } from 'zod';
import {
  CRITERION_ID,
  CRITERION_STATUS,
  FINDING_SEVERITY,
  QUALITY_CRITERIA,
} from '../../config/index.js';
import type { CriterionId } from '../../config/index.js';

export const STATUS_VALUES = [
  CRITERION_STATUS.NEEDS_FIX,
  CRITERION_STATUS.PASSED,
  CRITERION_STATUS.NOT_APPLICABLE,
] as const;

export const SEVERITY_VALUES = [
  FINDING_SEVERITY.MINOR,
  FINDING_SEVERITY.MAJOR,
  FINDING_SEVERITY.CRITICAL,
] as const;

export const criterionFindingSchema = z.object({
  file: z.string(),
  startLine: z.number().int(),
  endLine: z.number().int(),
  severity: z.enum(SEVERITY_VALUES),
  explanation: z.string(),
  suggestion: z.string(),
});

export const rawCriterionEvaluationSchema = z.object({
  score: z.number().nullable(),
  status: z.enum(STATUS_VALUES),
  summary: z.string(),
  findings: z.array(criterionFindingSchema).default([]),
});

export const geminiInspectionResponseSchema = z.object({
  [CRITERION_ID.IMPLEMENTATION]: rawCriterionEvaluationSchema,
  [CRITERION_ID.BUGS_AND_ERRORS]: rawCriterionEvaluationSchema,
  [CRITERION_ID.SECURITY]: rawCriterionEvaluationSchema,
  [CRITERION_ID.ERROR_HANDLING]: rawCriterionEvaluationSchema,
  [CRITERION_ID.EFFICIENCY]: rawCriterionEvaluationSchema,
  [CRITERION_ID.PERFORMANCE]: rawCriterionEvaluationSchema,
  [CRITERION_ID.MODULARITY]: rawCriterionEvaluationSchema,
  [CRITERION_ID.TESTING]: rawCriterionEvaluationSchema,
  [CRITERION_ID.READABILITY]: rawCriterionEvaluationSchema,
  [CRITERION_ID.SIMPLICITY]: rawCriterionEvaluationSchema,
  [CRITERION_ID.DOCUMENTATION]: rawCriterionEvaluationSchema,
  [CRITERION_ID.USABILITY]: rawCriterionEvaluationSchema,
  [CRITERION_ID.ETHICS_AND_TRANSPARENCY]: rawCriterionEvaluationSchema,
});

export type CriterionFinding = z.infer<typeof criterionFindingSchema>;
export type RawCriterionEvaluation = z.infer<typeof rawCriterionEvaluationSchema>;
export type GeminiInspectionResponse = z.infer<typeof geminiInspectionResponseSchema>;

/** Extends the base criterion evaluation with rubric metadata from config. */
export interface CriterionEvaluation extends RawCriterionEvaluation {
  criterionId: CriterionId;
  criterionName: string;
  weight: number;
}

export interface InspectionOutput {
  evaluations: CriterionEvaluation[];
  modelUsed: string;
}

/** Shared Gemini Schema for a single file-and-line finding. */
export const criterionFindingApiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    file: { type: Type.STRING },
    startLine: { type: Type.INTEGER },
    endLine: { type: Type.INTEGER },
    severity: {
      type: Type.STRING,
      enum: [...SEVERITY_VALUES],
    },
    explanation: { type: Type.STRING },
    suggestion: { type: Type.STRING },
  },
  required: [
    'file',
    'startLine',
    'endLine',
    'severity',
    'explanation',
    'suggestion',
  ],
};

const singleCriterionApiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    score: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Score from 0 to 10, or null if not_applicable.',
    },
    status: {
      type: Type.STRING,
      enum: [...STATUS_VALUES],
    },
    summary: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence assessment for this criterion.',
    },
    findings: {
      type: Type.ARRAY,
      description: 'Up to 3 most impactful findings for this criterion.',
      items: criterionFindingApiSchema,
    },
  },
  required: ['score', 'status', 'summary', 'findings'],
};

function buildInspectionApiSchema(): Schema {
  const properties: Record<string, Schema> = {};
  const required: string[] = [];

  for (const criterion of QUALITY_CRITERIA) {
    properties[criterion.id] = singleCriterionApiSchema;
    required.push(criterion.id);
  }

  return {
    type: Type.OBJECT,
    description: 'Evaluation results keyed by all 13 required code quality criterion IDs.',
    properties,
    required,
  };
}

/**
 * JSON Schema passed to the Gemini API. Using 13 required object keys instead of
 * a variable-length array prevents lightweight models from omitting criteria.
 */
export const geminiInspectionApiSchema: Schema = buildInspectionApiSchema();