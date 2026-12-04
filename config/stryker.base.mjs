// Shared Stryker baseline for the Jest workspaces. Paths (jest.config.cjs,
// tsconfig.json, mutate globs) resolve against the workspace cwd, so each
// app/package keeps a thin stryker.config.mjs that only overrides what
// differs (mutate scope, ignorePatterns, thresholds live in *.core.config).
export default {
  testRunner: 'jest',
  jest: {
    projectType: 'custom',
    configFile: 'jest.config.cjs',
  },
  mutate: ['src/**/*.{ts,tsx}', '!src/**/*.{test,spec}.{ts,tsx}'],
  reporters: ['clear-text', 'progress'],
  ignorePatterns: [
    'e2e/**',
    'test-results/**',
    'playwright-report/**',
    'coverage/**',
    '**/dist/**',
  ],
  coverageAnalysis: 'perTest',
  thresholds: { high: 80, low: 60, break: 60 },
  tsconfigFile: 'tsconfig.json',
};
