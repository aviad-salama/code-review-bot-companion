export interface RawSourceFile {
  path: string;
  content: string;
}

export interface NumberedSourceFile {
  path: string;
  lineCount: number;
  numberedContent: string;
}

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

const ALLOWED_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.py', '.java', '.cs', '.cpp', '.c', '.h',
  '.go', '.rs', '.rb', '.php', '.sql', '.html', '.css', '.json', '.yaml', '.yml', '.ipynb',
]);

function isRelevantFile(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, '/');

  if (IGNORED_SEGMENTS.some((segment) => normalized.includes(segment))) {
    return false;
  }

  const dotIndex = normalized.lastIndexOf('.');
  if (dotIndex === -1) {
    return false;
  }

  const ext = normalized.slice(dotIndex).toLowerCase();
  return ALLOWED_EXTENSIONS.has(ext);
}

export function preprocessCodebase(files: RawSourceFile[]): NumberedSourceFile[] {
  return files
    .filter((file) => isRelevantFile(file.path) && file.content.trim().length > 0)
    .map((file) => {
      const lines = file.content.split(/\r?\n/);
      const numberedContent = lines
        .map((line, index) => `${index + 1} | ${line}`)
        .join('\n');

      return {
        path: file.path.replace(/\\/g, '/'),
        lineCount: lines.length,
        numberedContent,
      };
    });
}
