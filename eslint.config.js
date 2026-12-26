// @ts-check
// ESLint is the TypeScript world's Ruff/flake8. This file is a list of config
// blocks; later blocks override earlier ones for the files they match.
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import sonarjs from 'eslint-plugin-sonarjs';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', '.astro/', 'coverage/']),

  // General bug-catching rules, similar to Ruff's F and E rules.
  js.configs.recommended,
  tseslint.configs.recommended,

  // Rules for .astro files, including accessibility checks on the HTML.
  astro.configs['flat/recommended'],
  astro.configs['flat/jsx-a11y-recommended'],

  // Rules that need type information, e.g. a promise you forgot to `await`.
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },

  // The type checker already reports undefined names, and knows Astro's globals.
  {
    files: ['**/*.{ts,astro}'],
    rules: { 'no-undef': 'off' },
  },

  // Complexity limits.
  {
    files: ['**/*.{js,mjs,ts,astro}'],
    plugins: { sonarjs },
    rules: {
      // Cyclomatic complexity: independent paths through a function (Ruff C901).
      complexity: ['error', 10],
      // Cognitive complexity: how hard the function is to follow; nesting costs extra.
      'sonarjs/cognitive-complexity': ['error', 15],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
    },
  },

  // A `describe` block is one long function, so function length means little in tests.
  {
    files: ['tests/**/*.ts'],
    rules: {
      'max-lines-per-function': 'off',
      // ESLint can't see the types of imported .astro files. `astro check` can.
      '@typescript-eslint/no-unsafe-argument': 'off',
    },
  },
);
