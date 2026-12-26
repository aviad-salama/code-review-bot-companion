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
  QUALITY_CRITERIA,
} from '../../../../src/config/index.js';
import {
  clampScore,
  sanitizeFindings,
  sanitizeInspectionEvaluations,
} from '../../../../src/agents/inspection/validator.js';
import {
  createNumberedFile,
  createRawInspectionResponse,
} from '../../../fixtures/reviewFixtures.js';

describe('inspection validator', () => {
  describe('clampScore', () => {
    it('preserves null and clamps out-of-range numeric values to 0-10 rounded to 1 decimal', () => {
      expect(clampScore(null)).toBeNull();
      expect(clampScore(-3.4)).toBe(0);
      expect(clampScore(12.8)).toBe(10);
      expect(clampScore(7.66)).toBe(7.7);
      expect(clampScore(0)).toBe(0);
    });
  });

  describe('sanitizeFindings', () => {
    const analyzedFiles = [
      createNumberedFile('repo/src/auth.ts', ['line 1', 'line 2', 'line 3', 'line 4']),
      createNumberedFile('repo/backend/index.ts', ['line 1', 'line 2']),
      createNumberedFile('repo/frontend/index.ts', ['line 1', 'line 2']),
    ];

    it('keeps valid findings, resolves unique suffix matches, and clamps reversed/out-of-bounds lines', () => {
      const sanitized = sanitizeFindings(
        [
          {
            file: 'src\\auth.ts',
            startLine: 15,
            endLine: 0,
            severity: FINDING_SEVERITY.CRITICAL,
            explanation: 'Missing token verification.',
            suggestion: 'Verify JWT before accessing protected resources.',
          },
        ],
        analyzedFiles,
      );

      // Unique suffix "src/auth.ts" resolves to "repo/src/auth.ts"; lines [15, 0] clamp to [1, 4].
      expect(sanitized).toEqual([
        {
          file: 'repo/src/auth.ts',
          startLine: 1,
          endLine: 4,
          severity: FINDING_SEVERITY.CRITICAL,
          explanation: 'Missing token verification.',
          suggestion: 'Verify JWT before accessing protected resources.',
        },
      ]);
    });

    it('drops hallucinated file paths and ambiguous suffix matches', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const sanitized = sanitizeFindings(
        [
          {
            file: 'repo/src/nonexistent.ts',
            startLine: 1,
            endLine: 1,
            severity: FINDING_SEVERITY.MAJOR,
            explanation: 'Hallucinated finding.',
            suggestion: 'Should be dropped.',
          },
          {
            // Matches both repo/backend/index.ts and repo/frontend/index.ts — ambiguous.
            file: 'index.ts',
            startLine: 1,
            endLine: 2,
            severity: FINDING_SEVERITY.MINOR,
            explanation: 'Ambiguous file reference.',
            suggestion: 'Should also be dropped.',
          },
        ],
        analyzedFiles,
      );

      expect(sanitized).toEqual([]);
      expect(warnSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('sanitizeInspectionEvaluations', () => {
    const analyzedFiles = [
      createNumberedFile('repo/src/app.ts', ['const a = 1;', 'const b = 2;']),
    ];

    it('returns all 13 criteria, clears N/A findings/scores, and enforces needs_fix when findings exist', () => {
      const raw = createRawInspectionResponse({
        [CRITERION_ID.SECURITY]: {
          // Model contradicted itself by giving score 10 + passed while reporting a valid finding.
          score: 10,
          status: CRITERION_STATUS.PASSED,
          summary: 'Found one security gap.',
          findings: [
            {
              file: 'repo/src/app.ts',
              startLine: 1,
              endLine: 2,
              severity: FINDING_SEVERITY.MAJOR,
              explanation: 'Hardcoded secret.',
              suggestion: 'Move secret to environment variables.',
            },
          ],
        },
        [CRITERION_ID.ETHICS_AND_TRANSPARENCY]: {
          score: 8,
          status: CRITERION_STATUS.NOT_APPLICABLE,
          summary: 'Not applicable to this CLI utility.',
          findings: [
            {
              file: 'repo/src/app.ts',
              startLine: 1,
              endLine: 1,
              severity: FINDING_SEVERITY.MINOR,
              explanation: 'Should be stripped for N/A.',
              suggestion: 'None.',
            },
          ],
        },
      });

      const evaluations = sanitizeInspectionEvaluations(raw, analyzedFiles);

      expect(evaluations).toHaveLength(QUALITY_CRITERIA.length);

      const security = evaluations.find((item) => item.criterionId === CRITERION_ID.SECURITY);
      expect(security?.status).toBe(CRITERION_STATUS.NEEDS_FIX);
      expect(security?.score).toBe(9);
      expect(security?.findings).toHaveLength(1);

      const ethics = evaluations.find(
        (item) => item.criterionId === CRITERION_ID.ETHICS_AND_TRANSPARENCY,
      );
      expect(ethics?.status).toBe(CRITERION_STATUS.NOT_APPLICABLE);
      expect(ethics?.score).toBeNull();
      expect(ethics?.findings).toEqual([]);
    });
  });
});
