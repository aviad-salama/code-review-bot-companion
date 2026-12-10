import type { NumberedSourceFile } from '../ingestion/index.js';
import type { CriterionEvaluation } from '../inspection/index.js';

const MAX_CHAT_CONTEXT_CHARS = 80_000;
const MAX_FALLBACK_FILES = 6;
const MIN_FILENAME_MATCH_LENGTH = 4;

interface MessageContent {
  content: string;
}

export interface DebateContextBundle {
  selectedFiles: NumberedSourceFile[];
  allFilePaths: string[];
}

function getBaseName(filePath: string): string {
  const slashIndex = filePath.lastIndexOf('/');
  if (slashIndex === -1) {
    return filePath;
  }
  return filePath.slice(slashIndex + 1);
}

function isFileMentionedInText(filePath: string, lowerText: string): boolean {
  const lowerPath = filePath.toLowerCase();
  if (lowerText.includes(lowerPath)) {
    return true;
  }

  const baseName = getBaseName(lowerPath);
  if (baseName.length >= MIN_FILENAME_MATCH_LENGTH && lowerText.includes(baseName)) {
    return true;
  }

  return false;
}

/**
 * Selects only the source files relevant to a criterion discussion so chat turns
 * stay compact, fast (under 10s), and well within Gemini token-per-minute limits.
 */
export function selectDebateContext(
  evaluation: CriterionEvaluation,
  sourceFiles: NumberedSourceFile[],
  history: MessageContent[],
  userMessage: string,
): DebateContextBundle {
  const selectedFiles: NumberedSourceFile[] = [];
  const selectedPaths = new Set<string>();
  let accumulatedChars = 0;

  const filesByPath = new Map<string, NumberedSourceFile>();
  for (const file of sourceFiles) {
    filesByPath.set(file.path, file);
  }

  const tryIncludeFile = (file: NumberedSourceFile): void => {
    if (selectedPaths.has(file.path)) {
      return;
    }

    const nextTotal = accumulatedChars + file.numberedContent.length;
    if (nextTotal <= MAX_CHAT_CONTEXT_CHARS || selectedFiles.length === 0) {
      selectedPaths.add(file.path);
      selectedFiles.push(file);
      accumulatedChars = nextTotal;
    }
  };

  // 1. Always include files explicitly cited in the criterion's current findings.
  for (const finding of evaluation.findings) {
    const matched = filesByPath.get(finding.file);
    if (matched) {
      tryIncludeFile(matched);
    }
  }

  // 2. Include any files referenced in the reviewer's latest message or chat history.
  const conversationParts = [userMessage];
  for (const msg of history) {
    conversationParts.push(msg.content);
  }
  const lowerConversation = conversationParts.join('\n').toLowerCase();

  for (const file of sourceFiles) {
    if (isFileMentionedInText(file.path, lowerConversation)) {
      tryIncludeFile(file);
    }
  }

  // 3. Include files mentioned in the criterion summary.
  const lowerSummary = evaluation.summary.toLowerCase();
  for (const file of sourceFiles) {
    if (isFileMentionedInText(file.path, lowerSummary)) {
      tryIncludeFile(file);
    }
  }

  // 4. Fallback for general questions on criteria without findings: include top core files.
  if (selectedFiles.length === 0) {
    for (const file of sourceFiles) {
      if (selectedFiles.length < MAX_FALLBACK_FILES) {
        tryIncludeFile(file);
      }
    }
  }

  return {
    selectedFiles,
    allFilePaths: sourceFiles.map((file) => file.path),
  };
}