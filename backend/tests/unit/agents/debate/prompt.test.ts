import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  CHAT_ROLE,
  CRITERION_ID,
  CRITERION_STATUS,
  MAX_DEBATE_TURNS,
} from '../../../../src/config/index.js';
import { buildDebatePrompt } from '../../../../src/agents/debate/prompt.js';
import {
  createCriterionEvaluation,
  createNumberedFile,
} from '../../../fixtures/reviewFixtures.js';

describe('buildDebatePrompt', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('formats prior user and assistant conversation history into the prompt', () => {
    const prompt = buildDebatePrompt({
      evaluation: createCriterionEvaluation(CRITERION_ID.SECURITY, {
        status: CRITERION_STATUS.NEEDS_FIX,
        score: 7,
      }),
      sourceFiles: [createNumberedFile('app/src/auth.ts', ['export const ok = true;'])],
      history: [
        {
          id: 'm1',
          role: CHAT_ROLE.USER,
          content: 'Why is this flagged?',
          createdAt: '2026-12-26T10:00:00.000Z',
        },
        {
          id: 'm2',
          role: CHAT_ROLE.ASSISTANT,
          content: 'Because validation is missing.',
          createdAt: '2026-12-26T10:00:05.000Z',
        },
      ],
      userMessage: 'It is validated in middleware.',
      nextExchangeNumber: 2,
    });

    expect(prompt).toContain('Reviewer: Why is this flagged?');
    expect(prompt).toContain('Bot: Because validation is missing.');
    expect(prompt).toContain(`This is exchange 2 of ${MAX_DEBATE_TURNS}.`);
  });

  it('includes final-turn instructions when exchange number reaches MAX_DEBATE_TURNS', () => {
    const prompt = buildDebatePrompt({
      evaluation: createCriterionEvaluation(CRITERION_ID.READABILITY),
      sourceFiles: [createNumberedFile('app/src/index.ts', ['export const x = 1;'])],
      history: [],
      userMessage: 'Last argument.',
      nextExchangeNumber: MAX_DEBATE_TURNS,
    });

    expect(prompt).toContain('FINAL TURN LIMIT');
    expect(prompt).toContain('decision="turn_limit_reached"');
    expect(prompt).toContain('No prior messages in this criterion thread.');
  });
});
