import {
  MAX_TOTAL_CHARACTERS,
  getFilePriority,
  isNotebookFile,
  isSupportedFilePath,
  isWithinFileSizeLimit,
  normalizePath,
} from './fileFilter.js';
import { extractNotebookCode } from './notebookParser.js';

export interface RawSourceFile {
  path: string;
  content: string;
}

export interface NumberedSourceFile {
  path: string;
  lineCount: number;
  numberedContent: string;
}

interface PreparedCandidate {
  path: string;
  priority: number;
  content: string;
}

/**
 * Filters, extracts notebook code, prioritizes core source files, prepends line numbers,
 * and enforces the total character budget before sending code to the AI agent.
 */
export function preprocessCodebase(files: RawSourceFile[]): NumberedSourceFile[] {
  const candidates: PreparedCandidate[] = [];

  for (const file of files) {
    const normalizedPath = normalizePath(file.path);

    if (isSupportedFilePath(normalizedPath)) {
      let usableContent: string | null = file.content;
      // Extract code cells before enforcing byte size limit,
      // so embedded base64 outputs do not reject valid notebooks.
      if (isNotebookFile(normalizedPath)) {
        usableContent = extractNotebookCode(file.content);
      }

      if (usableContent !== null && usableContent.trim().length > 0) {
        const byteSize = Buffer.byteLength(usableContent, 'utf-8');
        if (isWithinFileSizeLimit(byteSize)) {
          candidates.push({
            path: normalizedPath,
            priority: getFilePriority(normalizedPath),
            content: usableContent,
          });
        }
      }
    }
  }

  candidates.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    return a.path.localeCompare(b.path);
  });

  const result: NumberedSourceFile[] = [];
  let accumulatedChars = 0;

  for (const candidate of candidates) {
    const lines = candidate.content.split(/\r?\n/);
    const numberedContent = lines
      .map((line, index) => `${index + 1} | ${line}`)
      .join('\n');

    if (accumulatedChars + numberedContent.length <= MAX_TOTAL_CHARACTERS) {
      accumulatedChars += numberedContent.length;
      result.push({
        path: candidate.path,
        lineCount: lines.length,
        numberedContent,
      });
    }
  }

  return result;
}
