import { FILTER_REASON } from '../../config/index.js';
import type { FilterReason } from '../../config/index.js';

const IGNORED_DIRECTORIES = [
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

const LOW_PRIORITY_EXTENSIONS = new Set([
  '.json',
  '.yaml',
  '.yml',
  '.html',
]);

const CORE_FOLDER_SEGMENTS = [
  '/src/',
  '/app/',
  '/lib/',
  '/server/',
  '/client/',
  '/backend/',
  '/frontend/',
  '/routers/',
  '/services/',
  '/controllers/',
  '/agents/',
  '/ai/',
];

const TEST_MARKERS = ['/__tests__/', '/tests/', '/test/', '.test.', '.spec.', '/test_'];

export const MAX_SINGLE_FILE_BYTES = 150 * 1024;
export const MAX_TOTAL_CHARACTERS = 650_000;

export interface FileFilterRejection {
  accepted: false;
  reason: FilterReason;
  detail: string;
}

export interface FileFilterAcceptance {
  accepted: true;
}

export type FileFilterDecision = FileFilterAcceptance | FileFilterRejection;

/** Converts Windows backslashes to forward slashes for consistent matching. */
export function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

export function isNotebookFile(filePath: string): boolean {
  return normalizePath(filePath).toLowerCase().endsWith('.ipynb');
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

/** Evaluates a file path against generic code-review relevance rules. */
export function evaluateFilePath(filePath: string): FileFilterDecision {
  const normalized = normalizePath(filePath).toLowerCase();
  const padded = `/${normalized}`;

  for (const dir of IGNORED_DIRECTORIES) {
    if (padded.includes(`/${dir}`)) {
      return {
        accepted: false,
        reason: FILTER_REASON.IGNORED_DIRECTORY,
        detail: `Inside ignored directory (${dir.slice(0, -1)})`,
      };
    }
  }

  for (const segment of UI_BOILERPLATE_SEGMENTS) {
    if (padded.includes(segment)) {
      return {
        accepted: false,
        reason: FILTER_REASON.UI_LIBRARY_BOILERPLATE,
        detail: 'Generated UI component library boilerplate (components/ui)',
      };
    }
  }

  for (const suffix of IGNORED_SUFFIXES) {
    if (normalized.endsWith(suffix)) {
      return {
        accepted: false,
        reason: FILTER_REASON.MINIFIED_OR_GENERATED,
        detail: `Generated or minified file (${suffix})`,
      };
    }
  }

  const slashIndex = normalized.lastIndexOf('/');
  let fileName = normalized;
  if (slashIndex !== -1) {
    fileName = normalized.slice(slashIndex + 1);
  }

  if (IGNORED_FILENAMES.has(fileName)) {
    return {
      accepted: false,
      reason: FILTER_REASON.LOCKFILE,
      detail: 'Auto-generated dependency lockfile',
    };
  }

  if (isToolingConfigFile(fileName)) {
    return {
      accepted: false,
      reason: FILTER_REASON.TOOLING_CONFIG,
      detail: 'Build, linter, or compiler configuration boilerplate',
    };
  }

  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex === -1) {
    return {
      accepted: false,
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: 'File without a supported source code extension',
    };
  }

  const extension = fileName.slice(dotIndex);
  if (STYLESHEET_EXTENSIONS.has(extension)) {
    return {
      accepted: false,
      reason: FILTER_REASON.STYLESHEET,
      detail: `Stylesheet (${extension}) excluded from logic review`,
    };
  }

  if (!ALLOWED_EXTENSIONS.has(extension)) {
    return {
      accepted: false,
      reason: FILTER_REASON.UNSUPPORTED_EXTENSION,
      detail: `File type (${extension}) is not relevant for code review`,
    };
  }

  return { accepted: true };
}

export function isWithinFileSizeLimit(byteSize: number): boolean {
  return byteSize > 0 && byteSize <= MAX_SINGLE_FILE_BYTES;
}

/**
 * Assigns an ingestion priority (lower = included first) so core application logic
 * and tests are prioritized ahead of framework config and manifest files.
 */
export function getFilePriority(filePath: string): number {
  const normalized = `/${normalizePath(filePath).toLowerCase()}`;
  const slashIndex = normalized.lastIndexOf('/');
  const fileName = normalized.slice(slashIndex + 1);

  if (fileName.includes('.config.')) {
    return 4;
  }

  for (const marker of TEST_MARKERS) {
    if (normalized.includes(marker)) {
      return 3;
    }
  }

  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex !== -1) {
    const extension = fileName.slice(dotIndex);
    if (LOW_PRIORITY_EXTENSIONS.has(extension)) {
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