const IGNORED_SEGMENTS = [
  'node_modules/',
  '.git/',
  'dist/',
  'build/',
  '.next/',
  '__pycache__/',
  '.venv/',
  'coverage/',
];

const IGNORED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'composer.lock',
  'cargo.lock',
]);

const IGNORED_SUFFIXES = [
  '.min.js',
  '.min.css',
  '.bundle.js',
  '.map',
  '.d.ts',
];

const ALLOWED_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.cs', '.cpp', '.c', '.h',
  '.go', '.rs', '.rb', '.php', '.sql', '.html', '.css', '.json', '.yaml', '.yml', '.ipynb',
]);

const CONFIG_EXTENSIONS = new Set(['.json', '.yaml', '.yml', '.css', '.html']);

const CORE_FOLDER_SEGMENTS = [
  '/src/',
  '/app/',
  '/lib/',
  '/server/',
  '/client/',
  '/backend/',
  '/frontend/',
];

const TEST_MARKERS = ['/__tests__/', '/tests/', '/test/', '.test.', '.spec.'];

export const MAX_SINGLE_FILE_BYTES = 150 * 1024;
export const MAX_TOTAL_CHARACTERS = 400_000;

/** Converts Windows backslashes to forward slashes for consistent matching. */
export function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

export function isNotebookFile(filePath: string): boolean {
  return normalizePath(filePath).toLowerCase().endsWith('.ipynb');
}

/** Checks whether a file path points to a supported, non-generated source file. */
export function isSupportedFilePath(filePath: string): boolean {
  const normalized = normalizePath(filePath).toLowerCase();

  for (const segment of IGNORED_SEGMENTS) {
    if (normalized.includes(segment)) {
      return false;
    }
  }

  for (const suffix of IGNORED_SUFFIXES) {
    if (normalized.endsWith(suffix)) {
      return false;
    }
  }

  const slashIndex = normalized.lastIndexOf('/');
  let fileName = normalized;
  if (slashIndex !== -1) {
    fileName = normalized.slice(slashIndex + 1);
  }

  if (IGNORED_FILENAMES.has(fileName)) {
    return false;
  }

  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex === -1) {
    return false;
  }

  const extension = fileName.slice(dotIndex);
  return ALLOWED_EXTENSIONS.has(extension);
}

export function isWithinFileSizeLimit(byteSize: number): boolean {
  return byteSize > 0 && byteSize <= MAX_SINGLE_FILE_BYTES;
}

/**
 * Assigns an ingestion priority (lower = included first) so core application code
 * is prioritized over test files and configuration when enforcing token budgets.
 */
export function getFilePriority(filePath: string): number {
  const normalized = `/${normalizePath(filePath).toLowerCase()}`;

  for (const marker of TEST_MARKERS) {
    if (normalized.includes(marker)) {
      return 3;
    }
  }

  const dotIndex = normalized.lastIndexOf('.');
  if (dotIndex !== -1) {
    const extension = normalized.slice(dotIndex);
    if (CONFIG_EXTENSIONS.has(extension)) {
      return 4;
    }
  }

  for (const coreSegment of CORE_FOLDER_SEGMENTS) {
    if (normalized.includes(coreSegment)) {
      return 1;
    }
  }

  return 2;
}
