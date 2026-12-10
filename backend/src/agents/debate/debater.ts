import {
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  MAX_DEBATE_TURNS,
} from '../../config/index.js';
import type { DebateOutcome } from '../../config/index.js';
import { generateStructuredJson } from '../geminiClient.js';
import { clampScore, sanitizeFindings } from '../inspection/index.js';
import type { CriterionEvaluation } from '../inspection/index.js';
import { buildDebatePrompt } from './prompt.js';
import {
  geminiDebateApiSchema,
  geminiDebateResponseSchema,
} from './schema.js';
import type { DebateInput, DebateResult, RawDebateResponse } from './schema.js';

function normalizeReplyText(rawReply: string): string {
  return rawReply.replace(/\\n/g, '\n').trim();
}

function buildUpdatedEvaluation(
  input: DebateInput,
  data: RawDebateResponse,
): CriterionEvaluation {
  if (data.updatedStatus === CRITERION_STATUS.NOT_APPLICABLE) {
    return {
      ...input.evaluation,
      score: null,
      status: CRITERION_STATUS.NOT_APPLICABLE,
      summary: data.updatedSummary,
      findings: [],
    };
  }

  let verifiedFindings = sanitizeFindings(data.updatedFindings, input.sourceFiles);
  if (data.updatedStatus === CRITERION_STATUS.PASSED) {
    verifiedFindings = [];
  }

  let nextScore = clampScore(data.updatedScore);
  if (nextScore === null) {
    nextScore = input.evaluation.score;
  }

  return {
    ...input.evaluation,
    score: nextScore,
    status: data.updatedStatus,
    summary: data.updatedSummary,
    findings: verifiedFindings,
  };
}

/**
 * Runs one interactive debate/clarification turn for a specific criterion,
 * enforcing the 5-turn guardrail and verifying any updated file/line findings.
 */
export async function runCriterionDebate(input: DebateInput): Promise<DebateResult> {
  const prompt = buildDebatePrompt(input);
  const generation = await generateStructuredJson({
    prompt,
    responseSchema: geminiDebateApiSchema,
    temperature: 0.2,
  });

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(generation.text);
  } catch {
    throw new Error('Gemini returned malformed JSON during criterion debate.');
  }

  const validation = geminiDebateResponseSchema.safeParse(parsedJson);
  if (!validation.success) {
    throw new Error('Gemini debate response did not match the expected schema.');
  }

  const { data } = validation;
  const isFinalTurn = input.nextExchangeNumber >= MAX_DEBATE_TURNS;

  let finalOutcome: DebateOutcome = data.decision;
  if (isFinalTurn && finalOutcome === DEBATE_OUTCOME.IN_PROGRESS) {
    finalOutcome = DEBATE_OUTCOME.TURN_LIMIT_REACHED;
  }

  let updatedEvaluation: CriterionEvaluation | null = null;
  if (data.shouldUpdateEvaluation && finalOutcome !== DEBATE_OUTCOME.TURN_LIMIT_REACHED) {
    updatedEvaluation = buildUpdatedEvaluation(input, data);
  }

  return {
    reply: normalizeReplyText(data.reply),
    outcome: finalOutcome,
    updatedEvaluation,
    modelUsed: generation.modelUsed,
  };
}