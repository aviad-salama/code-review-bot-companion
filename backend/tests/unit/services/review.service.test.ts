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
  DEBATE_OUTCOME,
  FILTER_REASON,
  FINDING_SEVERITY,
  MAX_DEBATE_TURNS,
} from '../../../src/config/index.js';
import type { AnalysisProgressEvent } from '../../../src/agents/index.js';
import { ServiceError } from '../../../src/errors/index.js';
import { clearReviewRecords } from '../../../src/repositories/index.js';
import {
  acceptBotCriterionVerdict,
  createReviewSession,
  getReviewSessionById,
  overrideCriterionDecision,
  sendCriterionChatMessage,
} from '../../../src/services/review.service.js';
import {
  createAllCriterionEvaluations,
  createCriterionEvaluation,
} from '../../fixtures/reviewFixtures.js';

const { runCodeInspectionMock, runCriterionDebateMock } = vi.hoisted(() => ({
  runCodeInspectionMock: vi.fn(),
  runCriterionDebateMock: vi.fn(),
}));

vi.mock('../../../src/agents/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/agents/index.js')>();
  return {
    ...actual,
    runCodeInspection: runCodeInspectionMock,
    runCriterionDebate: runCriterionDebateMock,
  };
});

describe('review.service', () => {
  beforeEach(() => {
    clearReviewRecords();
  });

  function stubDefaultInspection() {
    const evaluations = createAllCriterionEvaluations({
      [CRITERION_ID.SECURITY]: {
        score: 6,
        status: CRITERION_STATUS.NEEDS_FIX,
        summary: 'Missing input validation.',
        findings: [
          {
            file: 'demo/src/app.ts',
            startLine: 1,
            endLine: 1,
            severity: FINDING_SEVERITY.MAJOR,
            explanation: 'Unvalidated request parameter.',
            suggestion: 'Validate with Zod.',
          },
        ],
      },
    });

    runCodeInspectionMock.mockResolvedValue({
      evaluations,
      modelUsed: 'gemini-3.5-flash-lite',
    });
  }

  describe('createReviewSession and getReviewSessionById', () => {
    it('creates, stores, and retrieves a review session while deduplicating filtered files', async () => {
      stubDefaultInspection();
      const progressEvents: AnalysisProgressEvent[] = [];

      const session = await createReviewSession(
        'Demo Project',
        [
          { path: 'demo/src/app.ts', content: 'export const x = 1;' },
          { path: 'demo/src/style.css', content: 'body {}' },
        ],
        {
          clientFilteredOutFiles: [
            {
              path: 'demo/src/style.css',
              reason: FILTER_REASON.STYLESHEET,
              detail: 'Excluded on client',
            },
            {
              path: 'demo/node_modules/',
              reason: FILTER_REASON.IGNORED_DIRECTORY,
              detail: 'Ignored directory (5 files)',
            },
          ],
          onProgress: (event) => {
            progressEvents.push(event);
          },
        },
      );

      expect(session.projectName).toBe('Demo Project');
      expect(session.analyzedFilesCount).toBe(1);
      expect(session.analyzedFilePaths).toEqual(['demo/src/app.ts']);
      // Security (weight 12) is 6/10 while the other 88% are 10/10 => 95.2.
      expect(session.overallScore).toBe(95.2);
      expect(session.initialOverallScore).toBe(95.2);
      // Duplicate path "demo/src/style.css" appears only once in merged metadata.
      expect(session.filteredOutFiles).toHaveLength(2);
      expect(progressEvents.length).toBeGreaterThanOrEqual(3);

      expect(getReviewSessionById(session.id)).toEqual(session);
      expect(getReviewSessionById('missing-id')).toBeUndefined();
    });

    it('throws ServiceError(400) when no supported source code files remain after preprocessing', async () => {
      await expect(
        createReviewSession('Empty Repo', [
          { path: 'demo/assets/logo.png', content: 'binary' },
        ]),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: 'No supported source code files found in the uploaded folder.',
      });
    });
  });

  describe('sendCriterionChatMessage', () => {
    it('appends messages, recalculates score on consensus update, and locks on turn limit', async () => {
      stubDefaultInspection();
      const session = await createReviewSession('Demo', [
        { path: 'demo/src/app.ts', content: 'export const x = 1;' },
      ]);

      const updatedSecurity = createCriterionEvaluation(CRITERION_ID.SECURITY, {
        score: 10,
        status: CRITERION_STATUS.PASSED,
        summary: 'Validated upstream.',
        findings: [],
      });

      runCriterionDebateMock.mockResolvedValueOnce({
        reply: 'Agreed, updating the security verdict.',
        outcome: DEBATE_OUTCOME.CONSENSUS_UPDATED,
        updatedEvaluation: updatedSecurity,
        modelUsed: 'gemini-3.5-flash-lite',
      });

      const afterTurn1 = await sendCriterionChatMessage(
        session.id,
        CRITERION_ID.SECURITY,
        'Input is validated by middleware.',
      );

      const discussion = afterTurn1.discussions[CRITERION_ID.SECURITY];
      expect(afterTurn1.overallScore).toBe(100);
      expect(discussion?.exchangeCount).toBe(1);
      expect(discussion?.messages).toHaveLength(2);
      expect(discussion?.messages[0]?.role).toBe(CHAT_ROLE.USER);
      expect(discussion?.messages[1]?.role).toBe(CHAT_ROLE.ASSISTANT);
      expect(discussion?.isLocked).toBe(false);

      // Next turn simulates reaching turn limit, which must lock the discussion.
      runCriterionDebateMock.mockResolvedValueOnce({
        reply: 'Turn limit reached, please override if needed.',
        outcome: DEBATE_OUTCOME.TURN_LIMIT_REACHED,
        updatedEvaluation: null,
        modelUsed: 'gemini-3.5-flash-lite',
      });

      const afterTurn2 = await sendCriterionChatMessage(
        session.id,
        CRITERION_ID.SECURITY,
        'One more point.',
      );
      expect(afterTurn2.discussions[CRITERION_ID.SECURITY]?.isLocked).toBe(true);

      await expect(
        sendCriterionChatMessage(session.id, CRITERION_ID.SECURITY, 'After lock'),
      ).rejects.toBeInstanceOf(ServiceError);
    });

    it('rejects missing review or criterion IDs with 404 and enforces maxExchanges', async () => {
      stubDefaultInspection();
      const session = await createReviewSession('Demo', [
        { path: 'demo/src/app.ts', content: 'export const x = 1;' },
      ]);

      await expect(
        sendCriterionChatMessage('unknown-review', CRITERION_ID.SECURITY, 'Hello'),
      ).rejects.toMatchObject({ statusCode: 404 });

      await expect(
        sendCriterionChatMessage(session.id, 'nonexistent_criterion', 'Hello'),
      ).rejects.toMatchObject({ statusCode: 404 });

      // Simulate 5 completed turns without locking to verify the exchangeCount guard.
      for (let turn = 1; turn <= MAX_DEBATE_TURNS; turn += 1) {
        runCriterionDebateMock.mockResolvedValueOnce({
          reply: `Reply ${turn}`,
          outcome: DEBATE_OUTCOME.IN_PROGRESS,
          updatedEvaluation: null,
          modelUsed: 'gemini-3.5-flash-lite',
        });
        // eslint-disable-next-line no-await-in-loop
        await sendCriterionChatMessage(session.id, CRITERION_ID.SECURITY, `Turn ${turn}`);
      }

      await expect(
        sendCriterionChatMessage(session.id, CRITERION_ID.SECURITY, 'Turn 6'),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: 'Maximum debate turn limit reached. Please accept or override the verdict.',
      });
    });
  });

  describe('acceptBotCriterionVerdict and overrideCriterionDecision', () => {
    it('locks discussion as CONSENSUS_KEPT when accepting the bot verdict', async () => {
      stubDefaultInspection();
      const session = await createReviewSession('Demo', [
        { path: 'demo/src/app.ts', content: 'export const x = 1;' },
      ]);

      const accepted = acceptBotCriterionVerdict(session.id, CRITERION_ID.SECURITY);
      const discussion = accepted.discussions[CRITERION_ID.SECURITY];

      expect(discussion?.outcome).toBe(DEBATE_OUTCOME.CONSENSUS_KEPT);
      expect(discussion?.isLocked).toBe(true);
      expect(accepted.overallScore).toBe(session.overallScore);
    });

    it('applies manual override, clears findings for passed/N/A, and recalculates overallScore', async () => {
      stubDefaultInspection();
      const session = await createReviewSession('Demo', [
        { path: 'demo/src/app.ts', content: 'export const x = 1;' },
      ]);

      // Override Security to NOT_APPLICABLE: remaining 12 criteria are all 10/10 => 100.
      const overriddenNa = overrideCriterionDecision(session.id, CRITERION_ID.SECURITY, {
        status: CRITERION_STATUS.NOT_APPLICABLE,
        score: 8,
        summary: 'Security handled at gateway.',
        note: '  Intentional internal script  ',
      });

      const securityNa = overriddenNa.evaluations.find(
        (item) => item.criterionId === CRITERION_ID.SECURITY,
      );
      expect(securityNa?.score).toBeNull();
      expect(securityNa?.findings).toEqual([]);
      expect(securityNa?.summary).toBe('Security handled at gateway.');
      expect(overriddenNa.overallScore).toBe(100);
      expect(overriddenNa.discussions[CRITERION_ID.SECURITY]?.outcome).toBe(
        DEBATE_OUTCOME.REVIEWER_OVERRIDDEN,
      );
      expect(overriddenNa.discussions[CRITERION_ID.SECURITY]?.overrideNote).toBe(
        'Intentional internal script',
      );

      // Override back to NEEDS_FIX with null score when currentScore is null -> falls back to 7.
      const overriddenNeedsFix = overrideCriterionDecision(session.id, CRITERION_ID.SECURITY, {
        status: CRITERION_STATUS.NEEDS_FIX,
        score: null,
      });

      const securityNeedsFix = overriddenNeedsFix.evaluations.find(
        (item) => item.criterionId === CRITERION_ID.SECURITY,
      );
      expect(securityNeedsFix?.score).toBe(7);

      // Override to PASSED with null score -> falls back to 10.
      const overriddenPassed = overrideCriterionDecision(session.id, CRITERION_ID.SECURITY, {
        status: CRITERION_STATUS.PASSED,
        score: null,
      });
      const securityPassed = overriddenPassed.evaluations.find(
        (item) => item.criterionId === CRITERION_ID.SECURITY,
      );
      expect(securityPassed?.score).toBe(10);
      expect(securityPassed?.findings).toEqual([]);
    });
  });
});
