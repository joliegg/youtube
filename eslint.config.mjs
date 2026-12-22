import houseStyle from '@aegis-framework/eslint-config';
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * ESLint's and typescript-eslint's recommended checks, then the house
 * formatting shared by every Aegis Framework project
 * (@aegis-framework/eslint-config). `bunx eslint --fix` applies almost all of
 * the formatting; its README lists each rule and what it asks for.
 */
export default defineConfig(
  {
    ignores: ['dist', 'docs', 'node_modules'],
  },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      'no-useless-escape': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  houseStyle,
);
