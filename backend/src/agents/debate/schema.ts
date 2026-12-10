import { Type } from '@google/genai';
import type { Schema } from '@google/genai';
import { z } from 'zod';
import { DEBATE_OUTCOME } from '../../config/index.js';
import type { ChatRole, CriterionId, DebateOutcome } from '../../config/index.js';
import type { NumberedSourceFile } from '../ingestion/index.js';
import {
  STATUS_VALUES,
  criterionFindingApiSchema,
  criterionFindingSchema,
} from '../inspection/index.js';
import type { CriterionEvaluation } from '../inspection/index.js';

const MODEL_DECISION_VALUES = [
  DEBATE_OUTCOME.IN_PROGRESS,
  DEBATE_OUTCOME.CONSENSUS_UPDATED,
  DEBATE_OUTCOME.CONSENSUS_KEPT,
  DEBATE_OUTCOME.TURN_LIMIT_REACHED,
] as const;

export const geminiDebateResponseSchema = z.object({
  reply: z.string().min(1),
  decision: z.enum(MODEL_DECISION_VALUES),
  shouldUpdateEvaluation: z.boolean(),
  updatedScore: z.number().nullable(),
  updatedStatus: z.enum(STATUS_VALUES),
  updatedSummary: z.string(),
  updatedFindings: z.array(criterionFindingSchema).default([]),
});

export type RawDebateResponse = z.infer<typeof geminiDebateResponseSchema>;

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface CriterionDiscussion {
  criterionId: CriterionId;
  messages: ChatMessage[];
  exchangeCount: number;
  maxExchanges: number;
  outcome: DebateOutcome;
  isLocked: boolean;
  overrideNote: string | null;
}

export interface DebateInput {
  evaluation: CriterionEvaluation;
  sourceFiles: NumberedSourceFile[];
  history: ChatMessage[];
  userMessage: string;
  nextExchangeNumber: number;
}

export interface DebateResult {
  reply: string;
  outcome: DebateOutcome;
  updatedEvaluation: CriterionEvaluation | null;
  modelUsed: string;
}

/** JSON Schema passed to Gemini for structured per-criterion debate turns. */
export const geminiDebateApiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Direct, evidence-based response to the human reviewer.',
    },
    decision: {
      type: Type.STRING,
      enum: [...MODEL_DECISION_VALUES],
      description: 'Debate state after this response.',
    },
    shouldUpdateEvaluation: {
      type: Type.BOOLEAN,
      description: 'True only if the criterion score, status, summary, or findings changed.',
    },
    updatedScore: {
      type: Type.NUMBER,
      nullable: true,
      description: 'Updated 0-10 score (or null if not_applicable).',
    },
    updatedStatus: {
      type: Type.STRING,
      enum: [...STATUS_VALUES],
    },
    updatedSummary: {
      type: Type.STRING,
      description: 'Updated concise summary for this criterion.',
    },
    updatedFindings: {
      type: Type.ARRAY,
      items: criterionFindingApiSchema,
      description: 'Full updated list of findings for this criterion.',
    },
  },
  required: [
    'reply',
    'decision',
    'shouldUpdateEvaluation',
    'updatedScore',
    'updatedStatus',
    'updatedSummary',
    'updatedFindings',
  ],
};