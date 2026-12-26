import { describe, expect, it } from 'vitest';
import { extractNotebookCode } from '../../../../src/agents/ingestion/notebookParser.js';

describe('extractNotebookCode', () => {
  it('extracts executable code cells in both array and string formats while skipping markdown', () => {
    const notebookJson = JSON.stringify({
      cells: [
        {
          cell_type: 'markdown',
          source: ['# Data Cleaning\n', 'Markdown should be ignored.'],
        },
        {
          cell_type: 'code',
          source: ['import math\n', 'print(math.sqrt(16))'],
          outputs: [{ data: { 'image/png': 'base64-payload-to-strip' } }],
        },
        {
          cell_type: 'code',
          source: '   \n\t  ',
        },
        {
          cell_type: 'code',
          source: 'result = 42',
        },
      ],
    });

    const extracted = extractNotebookCode(notebookJson);

    // Blank code cells increment the cell index counter but are omitted from output.
    expect(extracted).toBe(
      '# Cell 1\nimport math\nprint(math.sqrt(16))\n\n# Cell 3\nresult = 42',
    );
  });

  it('returns null when the input is malformed JSON', () => {
    expect(extractNotebookCode('{ invalid json')).toBeNull();
  });

  it('returns null when the notebook JSON does not match the expected cells schema', () => {
    const missingCells = JSON.stringify({ metadata: { language: 'python' } });
    const invalidCell = JSON.stringify({ cells: [{ cell_type: 123, source: null }] });

    expect(extractNotebookCode(missingCells)).toBeNull();
    expect(extractNotebookCode(invalidCell)).toBeNull();
  });

  it('returns null when the notebook contains no non-empty code cells', () => {
    const markdownOnly = JSON.stringify({
      cells: [
        { cell_type: 'markdown', source: 'Only notes here.' },
        { cell_type: 'code', source: [] },
      ],
    });

    expect(extractNotebookCode(markdownOnly)).toBeNull();
  });
});
