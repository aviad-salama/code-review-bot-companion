import { z } from 'zod';

const notebookCellSchema = z.object({
  cell_type: z.string(),
  source: z.union([z.string(), z.array(z.string())]),
});

const notebookSchema = z.object({
  cells: z.array(notebookCellSchema),
});

/**
 * Extracts only executable code cells from a Jupyter/Colab (.ipynb) JSON file.
 * Strips outputs, logs, and base64 images to save model tokens.
 */
export function extractNotebookCode(rawJson: string): string | null {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return null;
  }

  const validation = notebookSchema.safeParse(parsedJson);
  if (!validation.success) {
    return null;
  }

  const codeBlocks: string[] = [];
  let cellIndex = 0;

  for (const cell of validation.data.cells) {
    if (cell.cell_type === 'code') {
      cellIndex += 1;
      let cellSource = '';
      if (Array.isArray(cell.source)) {
        cellSource = cell.source.join('');
      } else {
        cellSource = cell.source;
      }

      if (cellSource.trim().length > 0) {
        codeBlocks.push(`# Cell ${cellIndex}\n${cellSource}`);
      }
    }
  }

  if (codeBlocks.length === 0) {
    return null;
  }

  return codeBlocks.join('\n\n');
}
