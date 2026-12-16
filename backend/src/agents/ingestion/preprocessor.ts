import { FILTER_REASON, SKIP_REASON } from '../../config/index.js';
import type { FilterReason, SkipReason } from '../../config/index.js';
import {
  MAX_SINGLE_FILE_BYTES,
  MAX_TOTAL_CHARACTERS,
  evaluateFilePath,
  getFilePriority,
  isNotebookFile,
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

export interface SkippedSourceFile {
  path: string;
  reason: SkipReason;
}

export interface FilteredOutFile {
  path: string;
  reason: FilterReason;
  detail: string;
}

export interface PreprocessResult {
  includedFiles: NumberedSourceFile[];
  skippedFiles: SkippedSourceFile[];
  filteredOutFiles: FilteredOutFile[];
}

interface PreparedCandidate {
  path: string;
  priority: number;
  content: string;
}

function buildNormalizedSet(paths: Set<string> | undefined): Set<string> {
  const normalized = new Set<string>();
  if (!paths) {
    return normalized;
  }

  for (const item of paths) {
    normalized.add(normalizePath(item));
  }

  return normalized;
}

/**
 * Filters, extracts notebook code, respects manual reviewer inclusions, prioritizes
 * core source files, prepends line numbers, and separates budget-skipped files.
 */
export function preprocessCodebase(
  files: RawSourceFile[],
  forceIncludePaths?: Set<string>,
): PreprocessResult {
  const candidates: PreparedCandidate[] = [];
  const skippedFiles: SkippedSourceFile[] = [];
  const filteredOutFiles: FilteredOutFile[] = [];
  const forcedSet = buildNormalizedSet(forceIncludePaths);

  for (const file of files) {
    const normalizedPath = normalizePath(file.path);
    const isForced = forcedSet.has(normalizedPath);
    const pathDecision = evaluateFilePath(normalizedPath);

    if (!isForced && !pathDecision.accepted) {
      filteredOutFiles.push({
        path: normalizedPath,
        reason: pathDecision.reason,
        detail: pathDecision.detail,
      });
    } else {
      let usableContent: string | null = file.content;

      if (isNotebookFile(normalizedPath)) {
        usableContent = extractNotebookCode(file.content);
      }

      if (usableContent === null || usableContent.trim().length === 0) {
        filteredOutFiles.push({
          path: normalizedPath,
          reason: FILTER_REASON.EMPTY_FILE,
          detail: 'File is empty or contains no executable code cells',
        });
      } else if (usableContent.includes('\u0000')) {
        filteredOutFiles.push({
          path: normalizedPath,
          reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
          detail: 'Binary file cannot be analyzed as source code',
        });
      } else {
        const byteSize = Buffer.byteLength(usableContent, 'utf-8');
        if (!isWithinFileSizeLimit(byteSize)) {
          const sizeKb = Math.round(byteSize / 1024);
          const limitKb = Math.round(MAX_SINGLE_FILE_BYTES / 1024);
          filteredOutFiles.push({
            path: normalizedPath,
            reason: FILTER_REASON.FILE_TOO_LARGE,
            detail: `File too large (${sizeKb} KB, limit is ${limitKb} KB)`,
          });
        } else {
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

  const includedFiles: NumberedSourceFile[] = [];
  let accumulatedChars = 0;

  for (const candidate of candidates) {
    const lines = candidate.content.split(/\r?\n/);
    const numberedContent = lines
      .map((line, index) => `${index + 1} | ${line}`)
      .join('\n');

    if (accumulatedChars + numberedContent.length <= MAX_TOTAL_CHARACTERS) {
      accumulatedChars += numberedContent.length;
      includedFiles.push({
        path: candidate.path,
        lineCount: lines.length,
        numberedContent,
      });
    } else {
      skippedFiles.push({
        path: candidate.path,
        reason: SKIP_REASON.TOKEN_BUDGET_EXCEEDED,
      });
    }
  }

  return {
    includedFiles,
    skippedFiles,
    filteredOutFiles,
  };
}