import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { CRITERION_STATUS, DEBATE_OUTCOME } from '../config';
import { createMockReviewSession } from '../test/fixtures';
import { buildSummaryMarkdown, downloadSummaryMarkdown } from './summaryExport';

describe('summaryExport', () => {
  describe('buildSummaryMarkdown', () => {
    it('renders score deltas, reviewer notes, findings, and the criteria table', () => {
      const base = createMockReviewSession({
        initialOverallScore: 80,
        overallScore: 86.5,
      });
      const securityDiscussion = base.discussions.security;
      if (securityDiscussion) {
        base.discussions.security = {
          ...securityDiscussion,
          outcome: DEBATE_OUTCOME.REVIEWER_OVERRIDDEN,
          overrideNote: 'Will fix in next sprint.',
        };
      }

      const markdown = buildSummaryMarkdown(base);

      expect(markdown).toContain('# Code Review Summary — Demo App');
      expect(markdown).toContain('**Final Quality Score:** 86.5 / 100 (Change: +6.5)');
      expect(markdown).toContain('## Action Items — Required Fixes (1)');
      expect(markdown).toContain('> **Reviewer Note:** Will fix in next sprint.');
      expect(markdown).toContain('**[MAJOR]** `demo-app/src/server.ts` (Lines 12–18)');
      expect(markdown).toContain('| 1 | Security Vulnerabilities | 12% | Needs Fix | 6 / 10 |');
      expect(markdown).toContain('| 3 | Ethics and Transparency | 4% | Not Applicable | N/A |');
    });

    it('renders a clean empty state when no criteria require fixes', () => {
      const base = createMockReviewSession();
      const allPassed = {
        ...base,
        evaluations: base.evaluations.map((item) => ({
          ...item,
          status: CRITERION_STATUS.PASSED,
          score: 10,
          findings: [],
        })),
      };

      const markdown = buildSummaryMarkdown(allPassed);

      expect(markdown).toContain('## Action Items — Required Fixes (0)');
      expect(markdown).toContain('No required code changes remain after the review.');
    });
  });

  describe('downloadSummaryMarkdown', () => {
    it('creates a slugged .md download link, clicks it, and revokes the object URL', () => {
      const createObjectUrlSpy = vi.fn().mockReturnValue('blob:mock-url');
      const revokeObjectUrlSpy = vi.fn();
      vi.stubGlobal('URL', {
        ...URL,
        createObjectURL: createObjectUrlSpy,
        revokeObjectURL: revokeObjectUrlSpy,
      });

      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      downloadSummaryMarkdown('My Express API!!', '# Report');

      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-url');

      // Non-alphanumeric project names fall back cleanly to "code-review-review-summary.md".
      downloadSummaryMarkdown('!!!', '# Report');
      expect(clickSpy).toHaveBeenCalledTimes(2);

      vi.unstubAllGlobals();
    });
  });
});
