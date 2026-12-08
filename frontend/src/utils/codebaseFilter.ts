import type { UploadableSourceFile } from '../services';

const IGNORED_FOLDERS = [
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

const MAX_SOURCE_FILE_BYTES = 150 * 1024;
// Notebooks may include base64 outputs that the backend strips before analysis.
const MAX_NOTEBOOK_FILE_BYTES = 5 * 1024 * 1024;
const MAX_UPLOAD_FILES = 300;

export interface FolderFilterResult {
  files: UploadableSourceFile[];
  skippedCount: number;
  detectedProjectName: string;
}

function isSupportedSourceFile(relativePath: string, fileSize: number): boolean {
  if (fileSize === 0) {
    return false;
  }

  const normalized = relativePath.replace(/\\/g, '/').toLowerCase();

  let maxBytes = MAX_SOURCE_FILE_BYTES;
  if (normalized.endsWith('.ipynb')) {
    maxBytes = MAX_NOTEBOOK_FILE_BYTES;
  }

  if (fileSize > maxBytes) {
    return false;
  }

  for (const folder of IGNORED_FOLDERS) {
    if (normalized.includes(folder)) {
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

/**
 * Filters a browser FileList to keep only supported source code files
 * and detects the root folder name as a default project title.
 */
export function filterSelectedFolderFiles(fileList: FileList): FolderFilterResult {
  const files: UploadableSourceFile[] = [];
  let skippedCount = 0;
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

      if (files.length < MAX_UPLOAD_FILES && isSupportedSourceFile(relativePath, file.size)) {
        files.push({ relativePath, file });
      } else {
        skippedCount += 1;
      }
    }
  }

  return {
    files,
    skippedCount,
    detectedProjectName,
  };
}
