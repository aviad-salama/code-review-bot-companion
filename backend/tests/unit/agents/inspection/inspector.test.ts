import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  CRITERION_ID,
  CRITERION_STATUS,
  FINDING_SEVERITY,
  PROGRESS_STATUS,
} from '../../../../src/config/index.js';
import type { AnalysisProgressEvent } from '../../../../src/agents/progress.js';
import { runCodeInspection } from '../../../../src/agents/inspection/inspector.js';
import {
  createNumberedFile,
  createRawInspectionResponse,
} from '../../../fixtures/reviewFixtures.js';

const { generateStructuredJsonMock } = vi.hoisted(() => ({
  generateStructuredJsonMock: vi.fn(),
}));

vi.mock('../../../../src/agents/geminiClient.js', () => ({
  generateStructuredJson: generateStructuredJsonMock,
}));

describe('runCodeInspection', () => {
  const files = [
    createNumberedFile('app/src/server.ts', ['const port = 3000;', 'console.log(port);']),
  ];

  it('validates the 13-criteria response, sanitizes findings, and emits progress', async () => {
    const rawPayload = createRawInspectionResponse({
      [CRITERION_ID.SECURITY]: {
        score: 8,
        status: CRITERION_STATUS.NEEDS_FIX,
        summary: 'Missing rate limiting.',
        findings: [
          {
            file: 'app/src/server.ts',
            startLine: 1,
            endLine: 99,
            severity: FINDING_SEVERITY.MAJOR,
            explanation: 'Endpoint has no rate limit.',
            suggestion: 'Add express-rate-limit middleware.',
          },
        ],
      },
    });

    generateStructuredJsonMock.mockResolvedValue({
      text: JSON.stringify(rawPayload),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    const events: AnalysisProgressEvent[] = [];
    const output = await runCodeInspection(files, (event) => {
      events.push(event);
    });

    expect(output.modelUsed).toBe('gemini-3.5-flash-lite');
    expect(output.evaluations).toHaveLength(13);

    const security = output.evaluations.find((item) => item.criterionId === CRITERION_ID.SECURITY);
    expect(security?.findings[0]?.endLine).toBe(2);

    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe(PROGRESS_STATUS.INFO);
    expect(events[0]?.model).toBe('gemini-3.5-flash-lite');
  });

  it('throws a descriptive error when Gemini returns malformed JSON', async () => {
    generateStructuredJsonMock.mockResolvedValue({
      text: '{ malformed',
      modelUsed: 'gemini-3.5-flash-lite',
    });

    await expect(runCodeInspection(files)).rejects.toThrow(
      'Gemini returned malformed JSON during code inspection.',
    );
  });

  it('throws a descriptive error when the JSON misses required criterion keys', async () => {
    generateStructuredJsonMock.mockResolvedValue({
      text: JSON.stringify({ implementation: { score: 8, status: 'passed', summary: 'ok' } }),
      modelUsed: 'gemini-3.5-flash-lite',
    });

    await expect(runCodeInspection(files)).rejects.toThrow(
      'Gemini inspection response did not match the 13-criteria schema.',
    );
  });
});
