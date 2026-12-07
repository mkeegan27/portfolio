import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import astro from 'eslint-plugin-astro';
import compat from 'eslint-plugin-compat';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: [
      '**/dist/',
      '**/.astro/',
      '.lighthouseci/',
      '**/playwright-report/',
      '**/test-results/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  comments.recommended,
  {
    rules: {
      // A disable has to say why it's there.
      '@eslint-community/eslint-comments/require-description': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use a union of string literals instead.' },
        { selector: 'ExportDefaultDeclaration', message: 'Use a named export.' },
      ],
    },
  },
  {
    // Tools that look up a default export by convention.
    files: ['**/*.config.{js,ts}', 'eslint.config.js'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.{jsx,tsx}'],
    ...jsxA11y.configs.strict,
  },
  {
    // Only code that runs in the browser has to meet the Baseline target.
    files: ['apps/site/src/**', 'packages/**/src/**'],
    ...compat.configs['flat/recommended'],
  },
  astro.configs['flat/recommended'],
  astro.configs['flat/jsx-a11y-strict'],
  {
    files: ['**/*.astro'],
    languageOptions: {
      globals: globals.browser,
      // astro-eslint-parser doesn't support the project service yet.
      parserOptions: { projectService: false, project: true },
    },
  },
  {
    files: ['*.{js,ts}', '**/*.config.{js,ts}', '**/test/**', '**/e2e/**'],
    languageOptions: { globals: globals.node },
  },
);
