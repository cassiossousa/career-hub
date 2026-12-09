import eslintReact from '@eslint-react/eslint-plugin';
import nodeTest from 'eslint-node-test';
import agentlint from 'eslint-plugin-agentlint';
import aiGuard from 'eslint-plugin-ai-guard';
import checkFile from 'eslint-plugin-check-file';
import jest from 'eslint-plugin-jest';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import llmCore from 'eslint-plugin-llm-core';
import newWithError from 'eslint-plugin-new-with-error';
import noBarrelFiles from 'eslint-plugin-no-barrel-files';
import noRelativeImportPaths from 'eslint-plugin-no-relative-import-paths';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import regexp from 'eslint-plugin-regexp';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';
import testingLibrary from 'eslint-plugin-testing-library';
import unusedImports from 'eslint-plugin-unused-imports';

// Kept in its own module so eslint.config.ts stays under the 240-line cap.
export const pluginRegistry = {
  // Register every plugin globally so `<plugin>/*` disable directives
  // resolve in any file - including zones where a plugin's rules are
  // intentionally scoped (e2e, specs, test helpers). Without this, a
  // disable comment outside a plugin's files scope fails with
  // "Definition for rule ... was not found".
  plugins: {
    '@eslint-react': eslintReact,
    'react-you-might-not-need-an-effect': reactYouMightNotNeedAnEffect,
    'jsx-a11y': jsxA11y,
    'react-hooks': reactHooks,
    sonarjs,
    agent: agentlint,
    'ai-guard': aiGuard,
    'llm-core': llmCore,
    'check-file': checkFile,
    'no-barrel-files': noBarrelFiles,
    jest,
    'node-test': nodeTest,
    playwright,
    regexp,
    'new-with-error': newWithError,
    'no-relative-import-paths': noRelativeImportPaths,
    security,
    'testing-library': testingLibrary,
    'unused-imports': unusedImports,
  },
};
