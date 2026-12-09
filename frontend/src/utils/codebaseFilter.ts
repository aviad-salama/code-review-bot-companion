import { FILTER_REASON } from '../config';
import type { UploadableSourceFile } from '../services';
import type { FilteredOutFile } from '../types';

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

const ALLOWED_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.cs', '.cpp', '.c', '.h',
  '.go', '.rs', '.rb', '.php', '.sql', '.html', '.json', '.yaml', '.yml', '.ipynb',
]);

const MAX_SOURCE_FILE_BYTES = 150 * 1024;
// Notebooks may include base64 outputs that the backend strips before analysis.
const MAX_NOTEBOOK_FILE_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_FILES = 300;

export interface FolderFilterResult {
  files: UploadableSourceFile[];
  filteredOutFiles: FilteredOutFile[];
  ignoredTotalCount: number;
  detectedProjectName: string;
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
): FilteredOutFile | null {
  const normalized = relativePath.replace(/\\/g, '/');
  const lower = normalized.toLowerCase();
  const paddedLower = `/${lower}`;

  for (const segment of UI_BOILERPLATE_SEGMENTS) {
    if (paddedLower.includes(segment)) {
      return {
        path: normalized,
        reason: FILTER_REASON.UI_LIBRARY_BOILERPLATE,
        detail: 'Generated UI library component (components/ui)',
      };
    }
  }

  for (const suffix of IGNORED_SUFFIXES) {
    if (lower.endsWith(suffix)) {
      return {
        path: normalized,
        reason: FILTER_REASON.MINIFIED_OR_GENERATED,
        detail: `Generated or minified file (${suffix})`,
      };
    }
  }

  const slashIndex = lower.lastIndexOf('/');
  let fileName = lower;
  if (slashIndex !== -1) {
    fileName = lower.slice(slashIndex + 1);
  }

  if (IGNORED_FILENAMES.has(fileName)) {
    return {
      path: normalized,
      reason: FILTER_REASON.LOCKFILE,
      detail: 'Auto-generated dependency lockfile',
    };
  }

  if (isToolingConfigFile(fileName)) {
    return {
      path: normalized,
      reason: FILTER_REASON.TOOLING_CONFIG,
      detail: 'Build, linter, or compiler configuration file',
    };
  }

  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex === -1) {
    return {
      path: normalized,
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: 'File without a supported source code extension',
    };
  }

  const extension = fileName.slice(dotIndex);
  if (STYLESHEET_EXTENSIONS.has(extension)) {
    return {
      path: normalized,
      reason: FILTER_REASON.STYLESHEET,
      detail: `Stylesheet (${extension}) excluded from logic review`,
    };
  }

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return {
      path: normalized,
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: `File type (${extension}) is not relevant for code review`,
    };
  }

  if (fileSize === 0) {
    return {
      path: normalized,
      reason: FILTER_REASON.EMPTY_FILE,
      detail: 'File is empty (0 bytes)',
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
      path: normalized,
      reason: FILTER_REASON.FILE_TOO_LARGE,
      detail: `File too large (${sizeKb} KB, limit is ${limitKb} KB)`,
    };
  }

  return null;
}

/**
 * Filters a browser FileList to keep relevant source code files and records
 * every filtered-out file (with grouped ignored directories) and its exact reason.
 */
export function filterSelectedFolderFiles(fileList: FileList): FolderFilterResult {
  const files: UploadableSourceFile[] = [];
  const filteredOutFiles: FilteredOutFile[] = [];
  const ignoredDirCounts = new Map<string, number>();
  let ignoredTotalCount = 0;
  let detectedProjectName = '';

  for (let i = 0; i < fileList.length; i += 1) {
    const file = fileList.item(i);
    if (file) {
      let relativePath = file.webkitRelativePath;
      if (!relativePath) {
        relativePath = file.name;
      }

      if (!detectedProjectName && relativePath.includes('/')) {
        const slashIndex = relativePath.indexOf('/');
        detectedProjectName = relativePath.slice(0, slashIndex);
      }

      const ignoredDirPrefix = findIgnoredFolderPrefix(relativePath);
      if (ignoredDirPrefix) {
        const currentCount = ignoredDirCounts.get(ignoredDirPrefix) ?? 0;
        ignoredDirCounts.set(ignoredDirPrefix, currentCount + 1);
        ignoredTotalCount += 1;
      } else {
        const rejection = evaluateCandidateFile(relativePath, file.size);
        if (rejection) {
          filteredOutFiles.push(rejection);
          ignoredTotalCount += 1;
        } else if (files.length >= MAX_UPLOAD_FILES) {
          filteredOutFiles.push({
            path: relativePath.replace(/\\/g, '/'),
            reason: FILTER_REASON.UPLOAD_COUNT_LIMIT,
            detail: `Exceeded maximum upload limit (${MAX_UPLOAD_FILES} files)`,
          });
          ignoredTotalCount += 1;
        } else {
          files.push({ relativePath, file });
        }
      }
    }
  }

  const groupedDirEntries: FilteredOutFile[] = [];
  ignoredDirCounts.forEach((count, dirPath) => {
    let unit = 'files';
    if (count === 1) {
      unit = 'file';
    }
    groupedDirEntries.push({
      path: dirPath,
      reason: FILTER_REASON.IGNORED_DIRECTORY,
      detail: `Ignored dependency/build directory (${count} ${unit})`,
    });
  });

  groupedDirEntries.sort((a, b) => a.path.localeCompare(b.path));
  filteredOutFiles.sort((a, b) => a.path.localeCompare(b.path));

  return {
    files,
    filteredOutFiles: [...groupedDirEntries, ...filteredOutFiles],
    ignoredTotalCount,
    detectedProjectName,
  };
}