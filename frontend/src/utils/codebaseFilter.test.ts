import { describe, expect, it } from 'vitest';
import { FILTER_REASON } from '../config';
import { createMockFile, createMockFileList } from '../test/fixtures';
import { filterSelectedFolderFiles, MAX_UPLOAD_FILES } from './codebaseFilter';

describe('filterSelectedFolderFiles', () => {
  it('detects project name, groups ignored directories, and classifies toggleable vs locked files', () => {
    const fileList = createMockFileList([
      createMockFile('index.ts', 'export const a = 1;', 'my-app/src/index.ts'),
      createMockFile('dep1.js', 'module.exports = {};', 'my-app/node_modules/pkg/dep1.js'),
      createMockFile('dep2.js', 'module.exports = {};', 'my-app/node_modules/pkg/dep2.js'),
      createMockFile('dist.js', 'console.log(1);', 'my-app/dist/dist.js'),
      createMockFile('styles.css', 'body { color: #fff; }', 'my-app/src/styles.css'),
      createMockFile('button.tsx', 'export const Btn = () => null;', 'my-app/src/components/ui/button.tsx'),
      createMockFile('package-lock.json', '{}', 'my-app/package-lock.json'),
      createMockFile('tsconfig.json', '{}', 'my-app/tsconfig.json'),
      createMockFile('bundle.min.js', 'var a=1;', 'my-app/public/bundle.min.js'),
      createMockFile('Dockerfile', 'FROM node:20', 'my-app/Dockerfile'),
      createMockFile('notes.txt', 'hello', 'my-app/notes.txt'),
      createMockFile('empty.ts', '', 'my-app/src/empty.ts'),
      createMockFile('logo.png', 'png', 'my-app/assets/logo.png'),
      createMockFile('huge.ts', 'x', 'my-app/src/huge.ts', 200 * 1024),
      createMockFile('train.ipynb', '{}', 'my-app/ml/train.ipynb', 1024 * 1024),
    ]);

    const result = filterSelectedFolderFiles(fileList);

    expect(result.detectedProjectName).toBe('my-app');

    // Ignored folders are grouped into single locked rows with singular/plural file counts.
    const nodeModulesEntry = result.entries.find((item) => item.path === 'my-app/node_modules/');
    const distEntry = result.entries.find((item) => item.path === 'my-app/dist/');
    expect(nodeModulesEntry?.currentDetail).toContain('2 files');
    expect(nodeModulesEntry?.canToggle).toBe(false);
    expect(distEntry?.currentDetail).toContain('1 file');

    // Valid source code and 1 MB notebooks (under 5 MB notebook limit) are auto-included.
    const includedPaths = result.entries
      .filter((item) => item.included)
      .map((item) => item.path);
    expect(includedPaths).toEqual(['my-app/ml/train.ipynb', 'my-app/src/index.ts']);

    // Empty, binary, and oversized source files cannot be toggled on.
    const emptyEntry = result.entries.find((item) => item.path === 'my-app/src/empty.ts');
    const binaryEntry = result.entries.find((item) => item.path === 'my-app/assets/logo.png');
    const hugeEntry = result.entries.find((item) => item.path === 'my-app/src/huge.ts');
    expect(emptyEntry).toMatchObject({
      canToggle: false,
      file: null,
      currentReason: FILTER_REASON.EMPTY_FILE,
    });
    expect(binaryEntry).toMatchObject({
      canToggle: false,
      file: null,
      currentReason: FILTER_REASON.UNSUPPORTED_EXTENSION,
    });
    expect(hugeEntry).toMatchObject({
      canToggle: false,
      file: null,
      currentReason: FILTER_REASON.FILE_TOO_LARGE,
    });

    // Stylesheets, UI boilerplate, lockfiles, configs, minified, and text files stay toggleable.
    const cssEntry = result.entries.find((item) => item.path === 'my-app/src/styles.css');
    const uiEntry = result.entries.find(
      (item) => item.path === 'my-app/src/components/ui/button.tsx',
    );
    const lockEntry = result.entries.find((item) => item.path === 'my-app/package-lock.json');
    const configEntry = result.entries.find((item) => item.path === 'my-app/tsconfig.json');
    const minEntry = result.entries.find((item) => item.path === 'my-app/public/bundle.min.js');
    expect(cssEntry).toMatchObject({ canToggle: true, currentReason: FILTER_REASON.STYLESHEET });
    expect(uiEntry).toMatchObject({
      canToggle: true,
      currentReason: FILTER_REASON.UI_LIBRARY_BOILERPLATE,
    });
    expect(lockEntry).toMatchObject({ canToggle: true, currentReason: FILTER_REASON.LOCKFILE });
    expect(configEntry).toMatchObject({
      canToggle: true,
      currentReason: FILTER_REASON.TOOLING_CONFIG,
    });
    expect(minEntry).toMatchObject({
      canToggle: true,
      currentReason: FILTER_REASON.MINIFIED_OR_GENERATED,
    });
  });

  it('caps auto-included files at MAX_UPLOAD_FILES and marks overflow files as toggleable', () => {
    const files: File[] = [];
    for (let i = 0; i < MAX_UPLOAD_FILES + 2; i += 1) {
      files.push(createMockFile(`f${i}.ts`, 'export const x = 1;', `repo/src/f${i}.ts`));
    }

    const result = filterSelectedFolderFiles(createMockFileList(files));
    const included = result.entries.filter((item) => item.included);
    const limitExcluded = result.entries.filter(
      (item) => item.currentReason === FILTER_REASON.UPLOAD_COUNT_LIMIT,
    );

    expect(included).toHaveLength(MAX_UPLOAD_FILES);
    expect(limitExcluded).toHaveLength(2);
    expect(limitExcluded[0]?.canToggle).toBe(true);
  });
});
