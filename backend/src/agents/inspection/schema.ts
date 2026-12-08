import { Type } from '@google/genai';
import type { Schema } from '@google/genai';
import { z } from 'zod';
import {
  CRITERION_STATUS,
  FINDING_SEVERITY,
} from '../../config/index.js';
import type { CriterionId } from '../../config/index.js';

const STATUS_VALUES = [
  CRITERION_STATUS.NEEDS_FIX,
  CRITERION_STATUS.PASSED,
  CRITERION_STATUS.NOT_APPLICABLE,
] as const;

const SEVERITY_VALUES = [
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
  criterionId: z.string(),
  score: z.number().nullable(),
  status: z.enum(STATUS_VALUES),
  summary: z.string(),
  findings: z.array(criterionFindingSchema).default([]),
});

export const geminiInspectionResponseSchema = z.object({
  evaluations: z.array(rawCriterionEvaluationSchema),
});

export type CriterionFinding = z.infer<typeof criterionFindingSchema>;
export type RawCriterionEvaluation = z.infer<typeof rawCriterionEvaluationSchema>;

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

/** JSON Schema passed to the Gemini API to enforce structured inspection output. */
export const geminiInspectionApiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    evaluations: {
      type: Type.ARRAY,
      description: 'Evaluation results for all 13 code quality criteria.',
      items: {
        type: Type.OBJECT,
        properties: {
          criterionId: { type: Type.STRING },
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
            description: 'Short overall assessment for this criterion.',
          },
          findings: {
            type: Type.ARRAY,
            items: {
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
            },
          },
        },
        required: ['criterionId', 'score', 'status', 'summary', 'findings'],
      },
    },
  },
  required: ['evaluations'],
};
