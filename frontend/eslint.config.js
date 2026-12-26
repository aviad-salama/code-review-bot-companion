import globals from 'globals';
import reactRefresh from 'eslint-plugin-react-refresh';
import path from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

export default [
  {
    ignores: [
      'dist',
      'coverage',
      'eslint.config.js',
      'vite.config.ts',
      'vitest.config.ts',
      'src/components/ui/**',
      'src/lib/**',
    ],
  },

  ...compat.config({
    extends: [
      'airbnb',
      'airbnb-typescript',
      'airbnb/hooks',
    ],
    // Enable type-aware lint rules using the frontend TypeScript configuration.
    parserOptions: {
      project: './tsconfig.json',
      tsconfigRootDir: __dirname,
      warnOnUnsupportedTypeScriptVersion: false,
    },
  }),

  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-refresh': reactRefresh,
    },
    rules: {
      'react/react-in-jsx-scope': 'off',
      'import/prefer-default-export': 'off',
      'import/extensions': 'off',
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      curly: ['error', 'all'],
      'linebreak-style': 'off',
      'eol-last': 'off',
      'react/jsx-props-no-spreading': 'off',
      'react/jsx-one-expression-per-line': 'off',
      'react/require-default-props': 'off',
      'no-restricted-exports': 'off',
      'no-plusplus': 'off',
      'no-restricted-syntax': 'off',
      // Input renders a native input and is valid inside a label.
      'jsx-a11y/label-has-associated-control': [
        'error',
        { controlComponents: ['Input'] },
      ],
    },
  },

  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: {
      'import/no-extraneous-dependencies': ['error', { devDependencies: true }],
      'react-refresh/only-export-components': 'off',
    },
  },
];