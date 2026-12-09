import globals from 'globals';
import path from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

export default [
  { ignores: ['dist', 'eslint.config.js', 'prisma', 'prisma.config.ts'] },

  ...compat.config({
    extends: [
      'airbnb-base',
      'airbnb-typescript/base',
    ],
    // Enable type-aware lint rules using the backend TypeScript configuration.
    parserOptions: {
      project: './tsconfig.json',
      tsconfigRootDir: __dirname,
      warnOnUnsupportedTypeScriptVersion: false,
    },
  }),

  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      'import/prefer-default-export': 'off',
      'import/extensions': 'off',
      curly: ['error', 'all'],
      'linebreak-style': 'off',
      'eol-last': 'off',
      'no-console': 'off',
      'no-plusplus': 'off',
      'no-restricted-syntax': 'off',
      'no-restricted-exports': 'off',
    },
  },
];