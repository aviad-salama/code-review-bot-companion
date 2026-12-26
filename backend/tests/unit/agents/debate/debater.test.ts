import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  CRITERION_ID,
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  FINDING_SEVERITY,
  MAX_DEBATE_TURNS,
} from '../../../../src/config/index.js';
import type { DebateInput, RawDebateResponse } from '../../../../src/agents/debate/schema.js';
import { runCriterionDebate } from '../../../../src/agents/debate/debater.js';
import {
  createCriterionEvaluation,
  createNumberedFile,
} from '../../../fixtures/reviewFixtures.js';

const { generateStructuredJsonMock } = vi.hoisted(() => ({
  generateStructuredJsonMock: vi.fn(),
}));

vi.mock('../../../../src/agents/geminiClient.js', () => ({
  generateStructuredJson: generateStructuredJsonMock,
}));

function createDebateInput(overrides: Partial<DebateInput> = {}): DebateInput {
  return {
    evaluation: createCriterionEvaluation(CRITERION_ID.SECURITY, {
      score: 7,
      status: CRITERION_STATUS.NEEDS_FIX,
      summary: 'Initial security finding.',
      findings: [
        {
          file: 'app/src/auth.ts',
          startLine: 1,
          endLine: 2,
          severity: FINDING_SEVERITY.MAJOR,
          explanation: 'Missing validation.',
          suggestion: 'Validate input with Zod.',
        },
      ],
    }),
    sourceFiles: [
      createNumberedFile('app/src/auth.ts', ['export function auth() {', '  return true;', '}']),
    ],
    history: [],
    userMessage: 'Validation happens in the upstream middleware.',
    nextExchangeNumber: 1,
    ...overrides,
  };
}

describe('runCriterionDebate', () => {
  it('normalizes reply newlines and updates evaluation when consensus is reached', async () => {
    const modelResponse: RawDebateResponse = {
      reply: 'Good point.\\nUpdating the score to reflect upstream validation.',
      decision: DEBATE_OUTCOME.CONSENSUS_UPDATED,
      shouldUpdateEvaluation: true,
      updatedScore: 10.4,
      updatedStatus: CRITERION_STATUS.PASSED,
      updatedSummary: 'Validation is enforced upstream.',
      updatedFindings: [
        {
          file: 'app/src/auth.ts',
          startLine: 1,
          endLine: 2,
          severity: FINDING_SEVERITY.MINOR,
          explanation: 'Should be cleared when passed.',
          suggestion: 'None.',
        },
      ],
    };

    generateStructuredJsonMock.mockResolvedValue({
      text: JSON.stringify(modelResponse),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    const result = await runCriterionDebate(createDebateInput());

    expect(result.reply).toBe(
      'Good point.\nUpdating the score to reflect upstream validation.',
    );
    expect(result.outcome).toBe(DEBATE_OUTCOME.CONSENSUS_UPDATED);
    expect(result.updatedEvaluation).toMatchObject({
      criterionId: CRITERION_ID.SECURITY,
      score: 10,
      status: CRITERION_STATUS.PASSED,
      summary: 'Validation is enforced upstream.',
      findings: [],
    });
  });

  it('sets score to null and clears findings when updated status is not_applicable', async () => {
    const modelResponse: RawDebateResponse = {
      reply: 'Agreed, this criterion does not apply here.',
      decision: DEBATE_OUTCOME.CONSENSUS_UPDATED,
      shouldUpdateEvaluation: true,
      updatedScore: 8,
      updatedStatus: CRITERION_STATUS.NOT_APPLICABLE,
      updatedSummary: 'Marked N/A after discussion.',
      updatedFindings: [],
    };

    generateStructuredJsonMock.mockResolvedValue({
      text: JSON.stringify(modelResponse),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    const result = await runCriterionDebate(createDebateInput());

    expect(result.updatedEvaluation?.score).toBeNull();
    expect(result.updatedEvaluation?.status).toBe(CRITERION_STATUS.NOT_APPLICABLE);
    expect(result.updatedEvaluation?.findings).toEqual([]);
  });

  it('preserves existing score when updatedScore is null on a needs_fix update', async () => {
    const modelResponse: RawDebateResponse = {
      reply: 'Adjusted the finding line numbers.',
      decision: DEBATE_OUTCOME.CONSENSUS_UPDATED,
      shouldUpdateEvaluation: true,
      updatedScore: null,
      updatedStatus: CRITERION_STATUS.NEEDS_FIX,
      updatedSummary: 'Refined security summary.',
      updatedFindings: [
        {
          file: 'app/src/auth.ts',
          startLine: 1,
          endLine: 50,
          severity: FINDING_SEVERITY.MINOR,
          explanation: 'Check return value.',
          suggestion: 'Verify token claims.',
        },
      ],
    };

    generateStructuredJsonMock.mockResolvedValue({
      text: JSON.stringify(modelResponse),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    const result = await runCriterionDebate(createDebateInput());

    expect(result.updatedEvaluation?.score).toBe(7);
    expect(result.updatedEvaluation?.findings[0]?.endLine).toBe(3);
  });

  it('enforces the 5-turn guardrail by converting in_progress to turn_limit_reached', async () => {
    const modelResponse: RawDebateResponse = {
      reply: 'Still disagreeing on the trade-off.',
      decision: DEBATE_OUTCOME.IN_PROGRESS,
      shouldUpdateEvaluation: true,
      updatedScore: 9,
      updatedStatus: CRITERION_STATUS.PASSED,
      updatedSummary: 'Should not apply on turn limit.',
      updatedFindings: [],
    };

    generateStructuredJsonMock.mockResolvedValue({
      text: JSON.stringify(modelResponse),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    const result = await runCriterionDebate(
      createDebateInput({ nextExchangeNumber: MAX_DEBATE_TURNS }),
    );

    expect(result.outcome).toBe(DEBATE_OUTCOME.TURN_LIMIT_REACHED);
    expect(result.updatedEvaluation).toBeNull();
  });

  it('throws clear errors on malformed JSON or schema mismatch', async () => {
    generateStructuredJsonMock.mockResolvedValueOnce({
      text: 'not-json',
      modelUsed: 'gemini-3.5-flash-lite',
    });

    await expect(runCriterionDebate(createDebateInput())).rejects.toThrow(
      'Gemini returned malformed JSON during criterion debate.',
    );

    generateStructuredJsonMock.mockResolvedValueOnce({
      text: JSON.stringify({ reply: '' }),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    await expect(runCriterionDebate(createDebateInput())).rejects.toThrow(
      'Gemini debate response did not match the expected schema.',
    );
  });
});
