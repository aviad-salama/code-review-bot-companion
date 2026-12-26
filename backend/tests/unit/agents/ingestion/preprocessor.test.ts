import { describe, expect, it } from 'vitest';
import { FILTER_REASON, SKIP_REASON } from '../../../../src/config/index.js';
import {
  MAX_SINGLE_FILE_BYTES,
  MAX_TOTAL_CHARACTERS,
} from '../../../../src/agents/ingestion/fileFilter.js';
import { preprocessCodebase } from '../../../../src/agents/ingestion/preprocessor.js';

describe('preprocessCodebase', () => {
  it('filters irrelevant paths, attaches 1-based line numbers, and sorts by priority then path', () => {
    const result = preprocessCodebase([
      { path: 'app\\package.json', content: '{"name":"app"}' },
      { path: 'app\\src\\zeta.ts', content: 'export const z = 1;\nexport const y = 2;' },
      { path: 'app\\src\\alpha.ts', content: 'export const a = 1;' },
      { path: 'app\\node_modules\\pkg\\index.js', content: 'module.exports = {};' },
      { path: 'app\\src\\styles.css', content: 'body { color: white; }' },
    ]);

    expect(result.includedFiles.map((file) => file.path)).toEqual([
      'app/src/alpha.ts',
      'app/src/zeta.ts',
      'app/package.json',
    ]);
    expect(result.includedFiles[1]).toEqual({
      path: 'app/src/zeta.ts',
      lineCount: 2,
      numberedContent: '1 | export const z = 1;\n2 | export const y = 2;',
    });
    expect(result.filteredOutFiles).toHaveLength(2);
    expect(result.skippedFiles).toEqual([]);
  });

  it('honors forceIncludePaths for normally excluded paths while still blocking unsafe content', () => {
    const forcedSet = new Set([
      'app\\src\\styles.css',
      'app/src/binary.css',
      'app/src/empty.css',
    ]);

    const result = preprocessCodebase(
      [
        { path: 'app/src/styles.css', content: '.card { padding: 8px; }' },
        { path: 'app/src/binary.css', content: 'abc\u0000def' },
        { path: 'app/src/empty.css', content: '   \n  ' },
      ],
      forcedSet,
    );

    expect(result.includedFiles.map((file) => file.path)).toEqual(['app/src/styles.css']);
    expect(result.filteredOutFiles).toEqual([
      {
        path: 'app/src/binary.css',
        reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
        detail: 'Binary file cannot be analyzed as source code',
      },
      {
        path: 'app/src/empty.css',
        reason: FILTER_REASON.EMPTY_FILE,
        detail: 'File is empty or contains no executable code cells',
      },
    ]);
  });

  it('extracts code cells from .ipynb files and filters out invalid notebooks as empty', () => {
    const validNotebook = JSON.stringify({
      cells: [{ cell_type: 'code', source: 'x = 1\nprint(x)' }],
    });

    const result = preprocessCodebase([
      { path: 'ml/train.ipynb', content: validNotebook },
      { path: 'ml/broken.ipynb', content: 'not valid json' },
    ]);

    expect(result.includedFiles).toHaveLength(1);
    expect(result.includedFiles[0]?.numberedContent).toBe(
      '1 | # Cell 1\n2 | x = 1\n3 | print(x)',
    );
    expect(result.filteredOutFiles[0]).toMatchObject({
      path: 'ml/broken.ipynb',
      reason: FILTER_REASON.EMPTY_FILE,
    });
  });

  it('filters out individual files exceeding MAX_SINGLE_FILE_BYTES', () => {
    const oversizedContent = 'a'.repeat(MAX_SINGLE_FILE_BYTES + 10);
    const result = preprocessCodebase([
      { path: 'app/src/huge.ts', content: oversizedContent },
    ]);

    expect(result.includedFiles).toEqual([]);
    expect(result.filteredOutFiles).toHaveLength(1);
    expect(result.filteredOutFiles[0]?.reason).toBe(FILTER_REASON.FILE_TOO_LARGE);
  });

  it('moves lower-priority files into skippedFiles when the total character budget is exceeded', () => {
    // Each file is 140 KB (under the 150 KB per-file limit), so 5 files exceed 650,000 chars.
    const chunk = 'x'.repeat(140_000);
    const files = [
      { path: 'app/src/core1.ts', content: chunk },
      { path: 'app/src/core2.ts', content: chunk },
      { path: 'app/src/core3.ts', content: chunk },
      { path: 'app/src/core4.ts', content: chunk },
      { path: 'app/package.json', content: chunk },
    ];

    const result = preprocessCodebase(files);
    const totalIncludedChars = result.includedFiles.reduce(
      (sum, file) => sum + file.numberedContent.length,
      0,
    );

    expect(totalIncludedChars).toBeLessThanOrEqual(MAX_TOTAL_CHARACTERS);
    expect(result.includedFiles).toHaveLength(4);
    expect(result.skippedFiles).toEqual([
      {
        path: 'app/package.json',
        reason: SKIP_REASON.TOKEN_BUDGET_EXCEEDED,
      },
    ]);
  });
});
