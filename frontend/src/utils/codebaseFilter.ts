import { FILTER_REASON } from '../config';
import type { FilterReason, PreScanFileEntry } from '../types';

const IGNORED_FOLDERS = [
  'node_modules/',
  '.git/',
  'dist/',
  'build/',
  '.next/',
  '__pycache__/',
  '.venv/',
  'venv/',
  'coverage/',
  '.pytest_cache/',
  '.mypy_cache/',
  'vendor/',
  'target/',
  'out/',
];

const UI_BOILERPLATE_SEGMENTS = [
  '/components/ui/',
];

const IGNORED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'composer.lock',
  'cargo.lock',
  'poetry.lock',
  'pipfile.lock',
  'uv.lock',
]);

const TOOLING_CONFIG_PREFIXES = [
  'postcss.config.',
  'tailwind.config.',
  'eslint.config.',
  '.eslintrc.',
  'prettier.config.',
  '.prettierrc.',
  'babel.config.',
  'tsconfig',
  'jsconfig.',
];

const TOOLING_CONFIG_EXACT = new Set([
  'components.json',
  '.eslintrc',
  '.prettierrc',
  '.browserslistrc',
]);

const IGNORED_SUFFIXES = [
  '.min.js',
  '.min.css',
  '.bundle.js',
  '.map',
  '.d.ts',
];

const STYLESHEET_EXTENSIONS = new Set([
  '.css',
  '.scss',
  '.sass',
  '.less',
]);

const BINARY_EXTENSIONS = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.svg',
  '.mp4', '.mp3', '.wav', '.avi', '.mov', '.webm',
  '.zip', '.tar', '.gz', '.rar', '.7z',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.o', '.class', '.jar', '.pyc', '.wasm',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.db', '.sqlite', '.sqlite3', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.cs', '.cpp', '.c', '.h',
  '.go', '.rs', '.rb', '.php', '.sql', '.html', '.json', '.yaml', '.yml', '.ipynb',
]);

const MAX_SOURCE_FILE_BYTES = 150 * 1024;
// Notebooks may include base64 outputs that the backend strips before analysis.
const MAX_NOTEBOOK_FILE_BYTES = 5 * 1024 * 1024;

export const MAX_UPLOAD_FILES = 300;
export const ESTIMATED_BUDGET_BYTES = 650_000;

export interface FolderFilterResult {
  entries: PreScanFileEntry[];
  detectedProjectName: string;
}

interface CandidateEvaluation {
  reason: FilterReason;
  detail: string;
  canToggle: boolean;
}

function findIgnoredFolderPrefix(relativePath: string): string | null {
  const normalized = relativePath.replace(/\\/g, '/');
  const lowerPadded = `/${normalized.toLowerCase()}`;

  for (const folder of IGNORED_FOLDERS) {
    const token = `/${folder}`;
    const matchIndex = lowerPadded.indexOf(token);
    if (matchIndex !== -1) {
      const endPos = matchIndex + folder.length;
      return normalized.slice(0, endPos);
    }
  }

  return null;
}

function isToolingConfigFile(fileName: string): boolean {
  if (TOOLING_CONFIG_EXACT.has(fileName)) {
    return true;
  }

  for (const prefix of TOOLING_CONFIG_PREFIXES) {
    if (fileName.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

function evaluateCandidateFile(
  relativePath: string,
  fileSize: number,
): CandidateEvaluation | null {
  const normalized = relativePath.replace(/\\/g, '/');
  const lower = normalized.toLowerCase();
  const paddedLower = `/${lower}`;

  if (fileSize === 0) {
    return {
      reason: FILTER_REASON.EMPTY_FILE,
      detail: 'File is empty (0 bytes)',
      canToggle: false,
    };
  }

  const slashIndex = lower.lastIndexOf('/');
  let fileName = lower;
  if (slashIndex !== -1) {
    fileName = lower.slice(slashIndex + 1);
  }

  const dotIndex = fileName.lastIndexOf('.');
  let extension = '';
  if (dotIndex !== -1) {
    extension = fileName.slice(dotIndex);
  }

  if (extension && BINARY_EXTENSIONS.has(extension)) {
    return {
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: `${extension} is not a code file (binary/media asset)`,
      canToggle: false,
    };
  }

  let maxBytes = MAX_SOURCE_FILE_BYTES;
  if (extension === '.ipynb') {
    maxBytes = MAX_NOTEBOOK_FILE_BYTES;
  }

  if (fileSize > maxBytes) {
    const sizeKb = Math.round(fileSize / 1024);
    const limitKb = Math.round(maxBytes / 1024);
    return {
      reason: FILTER_REASON.FILE_TOO_LARGE,
      detail: `File too large (${sizeKb} KB, limit is ${limitKb} KB)`,
      canToggle: false,
    };
  }

  for (const segment of UI_BOILERPLATE_SEGMENTS) {
    if (paddedLower.includes(segment)) {
      return {
        reason: FILTER_REASON.UI_LIBRARY_BOILERPLATE,
        detail: 'Generated UI library component (components/ui)',
        canToggle: true,
      };
    }
  }

  for (const suffix of IGNORED_SUFFIXES) {
    if (lower.endsWith(suffix)) {
      return {
        reason: FILTER_REASON.MINIFIED_OR_GENERATED,
        detail: `Generated or minified file (${suffix})`,
        canToggle: true,
      };
    }
  }

  if (IGNORED_FILENAMES.has(fileName)) {
    return {
      reason: FILTER_REASON.LOCKFILE,
      detail: 'Auto-generated dependency lockfile',
      canToggle: true,
    };
  }

  if (isToolingConfigFile(fileName)) {
    return {
      reason: FILTER_REASON.TOOLING_CONFIG,
      detail: 'Build, linter, or compiler configuration file',
      canToggle: true,
    };
  }

  if (!extension) {
    return {
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: 'File without a standard code extension',
      canToggle: true,
    };
  }

  if (STYLESHEET_EXTENSIONS.has(extension)) {
    return {
      reason: FILTER_REASON.STYLESHEET,
      detail: `Stylesheet (${extension}) excluded from logic review by default`,
      canToggle: true,
    };
  }

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return {
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: `${extension} is not a standard code file`,
      canToggle: true,
    };
  }

  return null;
}

/**
 * Classifies every file in a selected folder into selectable PreScanFileEntry records,
 * grouping ignored build/dependency directories while letting reviewers toggle text files.
 */
export function filterSelectedFolderFiles(fileList: FileList): FolderFilterResult {
  const entries: PreScanFileEntry[] = [];
  const ignoredDirCounts = new Map<string, number>();
  let autoIncludedCount = 0;
  let detectedProjectName = '';

  for (let i = 0; i < fileList.length; i += 1) {
    const file = fileList.item(i);
    if (file) {
      let relativePath = file.webkitRelativePath;
      if (!relativePath) {
        relativePath = file.name;
      }
      const normalizedPath = relativePath.replace(/\\/g, '/');

      if (!detectedProjectName && normalizedPath.includes('/')) {
        const slashIndex = normalizedPath.indexOf('/');
        detectedProjectName = normalizedPath.slice(0, slashIndex);
      }

      const ignoredDirPrefix = findIgnoredFolderPrefix(normalizedPath);
      if (ignoredDirPrefix) {
        const currentCount = ignoredDirCounts.get(ignoredDirPrefix) ?? 0;
        ignoredDirCounts.set(ignoredDirPrefix, currentCount + 1);
      } else {
        const rejection = evaluateCandidateFile(normalizedPath, file.size);
        if (rejection) {
          let storedFile: File | null = null;
          if (rejection.canToggle) {
            storedFile = file;
          }
          entries.push({
            path: normalizedPath,
            file: storedFile,
            sizeBytes: file.size,
            included: false,
            autoIncluded: false,
            canToggle: rejection.canToggle,
            defaultReason: rejection.reason,
            defaultDetail: rejection.detail,
            currentReason: rejection.reason,
            currentDetail: rejection.detail,
          });
        } else if (autoIncludedCount >= MAX_UPLOAD_FILES) {
          const detail = `Exceeded maximum upload limit (${MAX_UPLOAD_FILES} files)`;
          entries.push({
            path: normalizedPath,
            file,
            sizeBytes: file.size,
            included: false,
            autoIncluded: false,
            canToggle: true,
            defaultReason: FILTER_REASON.UPLOAD_COUNT_LIMIT,
            defaultDetail: detail,
            currentReason: FILTER_REASON.UPLOAD_COUNT_LIMIT,
            currentDetail: detail,
          });
        } else {
          autoIncludedCount += 1;
          entries.push({
            path: normalizedPath,
            file,
            sizeBytes: file.size,
            included: true,
            autoIncluded: true,
            canToggle: true,
            defaultReason: null,
            defaultDetail: null,
            currentReason: null,
            currentDetail: null,
          });
        }
      }
    }
  }

  const groupedDirEntries: PreScanFileEntry[] = [];
  ignoredDirCounts.forEach((count, dirPath) => {
    let unit = 'files';
    if (count === 1) {
      unit = 'file';
    }
    const detail = `Ignored dependency/build directory (${count} ${unit})`;
    groupedDirEntries.push({
      path: dirPath,
      file: null,
      sizeBytes: 0,
      included: false,
      autoIncluded: false,
      canToggle: false,
      defaultReason: FILTER_REASON.IGNORED_DIRECTORY,
      defaultDetail: detail,
      currentReason: FILTER_REASON.IGNORED_DIRECTORY,
      currentDetail: detail,
    });
  });

  groupedDirEntries.sort((a, b) => a.path.localeCompare(b.path));
  entries.sort((a, b) => a.path.localeCompare(b.path));

  return {
    entries: [...groupedDirEntries, ...entries],
    detectedProjectName,
  };
}