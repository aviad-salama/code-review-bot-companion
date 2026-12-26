import { describe, expect, it } from 'vitest';
import { CRITERION_STATUS, FILTER_REASON } from '../../../src/config/index.js';
import {
  chatBodySchema,
  overrideBodySchema,
  parseClientFilteredFiles,
  parseForceIncludePaths,
} from '../../../src/controllers/review.schemas.js';

describe('review.schemas', () => {
  describe('parseClientFilteredFiles', () => {
    it('parses a valid JSON array of client-filtered file metadata', () => {
      const payload = JSON.stringify([
        {
          path: 'app/node_modules/',
          reason: FILTER_REASON.IGNORED_DIRECTORY,
          detail: 'Ignored dependency directory (12 files)',
        },
      ]);

      expect(parseClientFilteredFiles(payload)).toEqual([
        {
          path: 'app/node_modules/',
          reason: FILTER_REASON.IGNORED_DIRECTORY,
          detail: 'Ignored dependency directory (12 files)',
        },
      ]);
    });

    it('returns an empty array for undefined, invalid JSON, or invalid schema items', () => {
      expect(parseClientFilteredFiles(undefined)).toEqual([]);
      expect(parseClientFilteredFiles('{broken')).toEqual([]);
      expect(
        parseClientFilteredFiles(
          JSON.stringify([{ path: 'app/a.ts', reason: 'unknown_reason', detail: 'bad' }]),
        ),
      ).toEqual([]);
    });
  });

  describe('parseForceIncludePaths', () => {
    it('returns a Set of non-empty paths when valid JSON is provided', () => {
      const parsed = parseForceIncludePaths(JSON.stringify(['app/src/styles.css', 'app/a.md']));

      expect(parsed).toEqual(new Set(['app/src/styles.css', 'app/a.md']));
    });

    it('returns an empty Set for undefined, invalid JSON, or invalid items', () => {
      expect(parseForceIncludePaths(undefined).size).toBe(0);
      expect(parseForceIncludePaths('not-json').size).toBe(0);
      expect(parseForceIncludePaths(JSON.stringify(['', 42])).size).toBe(0);
    });
  });

  describe('chatBodySchema', () => {
    it('trims valid messages and rejects blank or overly long messages', () => {
      const valid = chatBodySchema.safeParse({ message: '  Why is line 10 flagged?  ' });
      expect(valid.success).toBe(true);
      if (valid.success) {
        expect(valid.data.message).toBe('Why is line 10 flagged?');
      }

      expect(chatBodySchema.safeParse({ message: '   ' }).success).toBe(false);
      expect(chatBodySchema.safeParse({ message: 'a'.repeat(4001) }).success).toBe(false);
    });
  });

  describe('overrideBodySchema', () => {
    it('accepts valid status/score combinations and rejects out-of-range scores', () => {
      expect(
        overrideBodySchema.safeParse({
          status: CRITERION_STATUS.NOT_APPLICABLE,
          score: null,
          note: 'Not relevant for CLI tool',
        }).success,
      ).toBe(true);

      expect(
        overrideBodySchema.safeParse({
          status: CRITERION_STATUS.PASSED,
          score: 11,
        }).success,
      ).toBe(false);

      expect(
        overrideBodySchema.safeParse({
          status: 'invalid_status',
          score: 8,
        }).success,
      ).toBe(false);
    });
  });
});
