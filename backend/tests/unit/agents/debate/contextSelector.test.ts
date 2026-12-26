import { describe, expect, it } from 'vitest';
import {
  CRITERION_ID,
  CRITERION_STATUS,
  FINDING_SEVERITY,
} from '../../../../src/config/index.js';
import { selectDebateContext } from '../../../../src/agents/debate/contextSelector.js';
import {
  createCriterionEvaluation,
  createNumberedFile,
} from '../../../fixtures/reviewFixtures.js';

describe('selectDebateContext', () => {
  const sourceFiles = [
    createNumberedFile('app/src/auth.ts', ['export function login() {}']),
    createNumberedFile('app/src/db.ts', ['export function query() {}']),
    createNumberedFile('app/src/routes/orders.ts', ['export function listOrders() {}']),
    createNumberedFile('app/src/utils/hash.ts', ['export function hash() {}']),
    createNumberedFile('app/src/a.ts', ['export const tiny = 1;']),
  ];

  it('selects files from findings, chat history/user message, and summary in priority order without duplicates', () => {
    const evaluation = createCriterionEvaluation(CRITERION_ID.SECURITY, {
      status: CRITERION_STATUS.NEEDS_FIX,
      score: 7,
      summary: 'Review password handling inside hash.ts.',
      findings: [
        {
          file: 'app/src/auth.ts',
          startLine: 1,
          endLine: 1,
          severity: FINDING_SEVERITY.MAJOR,
          explanation: 'Weak auth check.',
          suggestion: 'Use middleware.',
        },
      ],
    });

    const bundle = selectDebateContext(
      evaluation,
      sourceFiles,
      [{ content: 'Earlier we discussed app/src/auth.ts and orders.ts.' }],
      'Please also inspect app/src/db.ts.',
    );

    expect(bundle.selectedFiles.map((file) => file.path)).toEqual([
      'app/src/auth.ts',
      'app/src/db.ts',
      'app/src/routes/orders.ts',
      'app/src/utils/hash.ts',
    ]);
    expect(bundle.allFilePaths).toHaveLength(sourceFiles.length);
  });

  it('falls back to up to 6 top source files when no specific files are cited anywhere', () => {
    const manyFiles = Array.from({ length: 8 }, (_, index) => (
      createNumberedFile(`app/src/module${index + 1}.ts`, [`export const v = ${index};`])
    ));

    const evaluation = createCriterionEvaluation(CRITERION_ID.READABILITY, {
      summary: 'General readability looks clean.',
      findings: [],
    });

    const bundle = selectDebateContext(
      evaluation,
      manyFiles,
      [],
      'Can you explain your general impression?',
    );

    expect(bundle.selectedFiles).toHaveLength(6);
    expect(bundle.selectedFiles[0]?.path).toBe('app/src/module1.ts');
    expect(bundle.selectedFiles[5]?.path).toBe('app/src/module6.ts');
  });

  it('always includes the first relevant file even if it exceeds the 80K char budget, then stops adding more', () => {
    const hugeFile = createNumberedFile('app/src/huge.ts', ['x'.repeat(85_000)]);
    const secondFile = createNumberedFile('app/src/other.ts', ['export const ok = true;']);

    const evaluation = createCriterionEvaluation(CRITERION_ID.EFFICIENCY, {
      summary: 'Check huge.ts and other.ts.',
      findings: [
        {
          file: 'app/src/huge.ts',
          startLine: 1,
          endLine: 1,
          severity: FINDING_SEVERITY.MINOR,
          explanation: 'Large file.',
          suggestion: 'Split module.',
        },
      ],
    });

    const bundle = selectDebateContext(
      evaluation,
      [hugeFile, secondFile],
      [],
      'What about other.ts?',
    );

    expect(bundle.selectedFiles.map((file) => file.path)).toEqual(['app/src/huge.ts']);
  });
});
