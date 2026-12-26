import { describe, expect, it } from 'vitest';
import { FILTER_REASON } from '../../../../src/config/index.js';
import {
  MAX_SINGLE_FILE_BYTES,
  evaluateFilePath,
  getFilePriority,
  isNotebookFile,
  isWithinFileSizeLimit,
  normalizePath,
} from '../../../../src/agents/ingestion/fileFilter.js';

describe('fileFilter', () => {
  describe('normalizePath', () => {
    it('replaces Windows backslashes with forward slashes', () => {
      expect(normalizePath('project\\src\\services\\review.ts')).toBe(
        'project/src/services/review.ts',
      );
    });
  });

  describe('isNotebookFile', () => {
    it('detects Jupyter notebooks case-insensitively across path formats', () => {
      expect(isNotebookFile('ml\\Experiment.IPYNB')).toBe(true);
      expect(isNotebookFile('src/model.py')).toBe(false);
    });
  });

  describe('evaluateFilePath', () => {
    it('accepts supported source code and notebook extensions', () => {
      expect(evaluateFilePath('my-app/src/index.ts')).toEqual({ accepted: true });
      expect(evaluateFilePath('my-app\\notebooks\\train.ipynb')).toEqual({ accepted: true });
      expect(evaluateFilePath('my-app/db/schema.sql')).toEqual({ accepted: true });
    });

    it('rejects files inside ignored dependency or build directories', () => {
      const decision = evaluateFilePath('my-app/node_modules/express/index.js');

      expect(decision.accepted).toBe(false);
      if (!decision.accepted) {
        expect(decision.reason).toBe(FILTER_REASON.IGNORED_DIRECTORY);
      }
    });

    it('rejects generated UI component boilerplate inside components/ui', () => {
      const decision = evaluateFilePath('frontend/src/components/ui/button.tsx');

      expect(decision.accepted).toBe(false);
      if (!decision.accepted) {
        expect(decision.reason).toBe(FILTER_REASON.UI_LIBRARY_BOILERPLATE);
      }
    });

    it('rejects minified bundles, source maps, and TypeScript declaration files', () => {
      const minified = evaluateFilePath('public/vendor.min.js');
      const declaration = evaluateFilePath('src/types/env.d.ts');

      expect(minified.accepted).toBe(false);
      expect(declaration.accepted).toBe(false);
      if (!minified.accepted && !declaration.accepted) {
        expect(minified.reason).toBe(FILTER_REASON.MINIFIED_OR_GENERATED);
        expect(declaration.reason).toBe(FILTER_REASON.MINIFIED_OR_GENERATED);
      }
    });

    it('rejects dependency lockfiles', () => {
      const decision = evaluateFilePath('my-app/package-lock.json');

      expect(decision.accepted).toBe(false);
      if (!decision.accepted) {
        expect(decision.reason).toBe(FILTER_REASON.LOCKFILE);
      }
    });

    it('rejects tooling configuration files by exact name and prefix', () => {
      const exactMatch = evaluateFilePath('frontend/components.json');
      const prefixMatch = evaluateFilePath('backend/tsconfig.test.json');

      expect(exactMatch.accepted).toBe(false);
      expect(prefixMatch.accepted).toBe(false);
      if (!exactMatch.accepted && !prefixMatch.accepted) {
        expect(exactMatch.reason).toBe(FILTER_REASON.TOOLING_CONFIG);
        expect(prefixMatch.reason).toBe(FILTER_REASON.TOOLING_CONFIG);
      }
    });

    it('rejects stylesheet extensions separately from general unsupported files', () => {
      const decision = evaluateFilePath('frontend/src/index.css');

      expect(decision.accepted).toBe(false);
      if (!decision.accepted) {
        expect(decision.reason).toBe(FILTER_REASON.STYLESHEET);
      }
    });

    it('rejects files without an extension or with unsupported binary extensions', () => {
      const noExtension = evaluateFilePath('project/Dockerfile');
      const imageFile = evaluateFilePath('project/assets/logo.png');

      expect(noExtension.accepted).toBe(false);
      expect(imageFile.accepted).toBe(false);
      if (!noExtension.accepted && !imageFile.accepted) {
        expect(noExtension.reason).toBe(FILTER_REASON.UNSUPPORTED_EXTENSION);
        expect(imageFile.reason).toBe(FILTER_REASON.UNSUPPORTED_EXTENSION);
      }
    });
  });

  describe('isWithinFileSizeLimit', () => {
    it('enforces strict lower (1 byte) and upper (150 KB) boundaries', () => {
      expect(isWithinFileSizeLimit(0)).toBe(false);
      expect(isWithinFileSizeLimit(-10)).toBe(false);
      expect(isWithinFileSizeLimit(1)).toBe(true);
      expect(isWithinFileSizeLimit(MAX_SINGLE_FILE_BYTES)).toBe(true);
      expect(isWithinFileSizeLimit(MAX_SINGLE_FILE_BYTES + 1)).toBe(false);
    });
  });

  describe('getFilePriority', () => {
    it('assigns highest priority (1) to core source folders and lowest (4) to configs', () => {
      expect(getFilePriority('repo/src/controllers/review.ts')).toBe(1);
      expect(getFilePriority('repo/main.py')).toBe(2);
      expect(getFilePriority('repo/src/services/review.test.ts')).toBe(3);
      expect(getFilePriority('repo/vite.config.ts')).toBe(4);
      expect(getFilePriority('repo/package.json')).toBe(4);
    });
  });
});
