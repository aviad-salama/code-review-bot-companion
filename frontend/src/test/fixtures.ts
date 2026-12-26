import {
  CRITERION_STATUS,
  DEBATE_OUTCOME,
  FILTER_REASON,
  FINDING_SEVERITY,
  MAX_DEBATE_TURNS,
} from '../config';
import type {
  CriterionDiscussion,
  CriterionEvaluation,
  ReviewSession,
} from '../types';

/** Creates a File instance with an optional webkitRelativePath and custom byte size. */
export function createMockFile(
  name: string,
  content: string,
  relativePath?: string,
  overrideSize?: number,
): File {
  const file = new File([content], name, { type: 'text/plain' });

  if (relativePath !== undefined) {
    Object.defineProperty(file, 'webkitRelativePath', {
      value: relativePath,
      configurable: true,
    });
  }

  if (overrideSize !== undefined) {
    Object.defineProperty(file, 'size', {
      value: overrideSize,
      configurable: true,
    });
  }

  return file;
}

/** Wraps an array of File objects in a FileList-compatible object for jsdom tests. */
export function createMockFileList(files: File[]): FileList {
  const list: Record<number | string, unknown> = {
    length: files.length,
    item: (index: number): File | null => {
      const found = files[index];
      if (found === undefined) {
        return null;
      }
      return found;
    },
    [Symbol.iterator]: function* iterateFiles() {
      for (const file of files) {
        yield file;
      }
    },
  };

  files.forEach((file, index) => {
    list[index] = file;
  });

  return list as unknown as FileList;
}

/** Builds a realistic ReviewSession fixture with customizable evaluations and discussions. */
export function createMockReviewSession(
  overrides: Partial<ReviewSession> = {},
): ReviewSession {
  const defaultEvaluations: CriterionEvaluation[] = [
    {
      criterionId: 'security',
      criterionName: 'Security Vulnerabilities',
      weight: 12,
      score: 6,
      status: CRITERION_STATUS.NEEDS_FIX,
      summary: 'Input validation is missing on the upload endpoint.',
      findings: [
        {
          file: 'demo-app/src/server.ts',
          startLine: 12,
          endLine: 18,
          severity: FINDING_SEVERITY.MAJOR,
          explanation: 'User input is concatenated without validation.',
          suggestion: 'Validate request fields using Zod.',
        },
      ],
    },
    {
      criterionId: 'readability',
      criterionName: 'Readability',
      weight: 6,
      score: 10,
      status: CRITERION_STATUS.PASSED,
      summary: 'Code naming and structure are clear and consistent.',
      findings: [],
    },
    {
      criterionId: 'ethics_and_transparency',
      criterionName: 'Ethics and Transparency',
      weight: 4,
      score: null,
      status: CRITERION_STATUS.NOT_APPLICABLE,
      summary: 'No user profiling or opaque automation in this utility.',
      findings: [],
    },
  ];

  const defaultDiscussions: Record<string, CriterionDiscussion> = {
    security: {
      criterionId: 'security',
      messages: [],
      exchangeCount: 0,
      maxExchanges: MAX_DEBATE_TURNS,
      outcome: DEBATE_OUTCOME.OPEN,
      isLocked: false,
      overrideNote: null,
    },
    readability: {
      criterionId: 'readability',
      messages: [],
      exchangeCount: 0,
      maxExchanges: MAX_DEBATE_TURNS,
      outcome: DEBATE_OUTCOME.OPEN,
      isLocked: false,
      overrideNote: null,
    },
    ethics_and_transparency: {
      criterionId: 'ethics_and_transparency',
      messages: [],
      exchangeCount: 0,
      maxExchanges: MAX_DEBATE_TURNS,
      outcome: DEBATE_OUTCOME.OPEN,
      isLocked: false,
      overrideNote: null,
    },
  };

  return {
    id: 'review-123',
    projectName: 'Demo App',
    modelUsed: 'gemini-3.5-flash-lite',
    analyzedFilesCount: 2,
    analyzedFilePaths: ['demo-app/src/server.ts', 'demo-app/src/utils.ts'],
    skippedFiles: [],
    filteredOutFiles: [
      {
        path: 'demo-app/node_modules/',
        reason: FILTER_REASON.IGNORED_DIRECTORY,
        detail: 'Ignored dependency/build directory (10 files)',
      },
    ],
    initialOverallScore: 82.5,
    overallScore: 82.5,
    evaluations: defaultEvaluations,
    discussions: defaultDiscussions,
    createdAt: '2026-12-23T10:00:00.000Z',
    ...overrides,
  };
}
