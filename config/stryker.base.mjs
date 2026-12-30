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
  // json feeds check-mutation-floor (per-file score gate in
  // check-mutation-diff); clear-text/progress stay for humans.
  reporters: ['clear-text', 'progress', 'json'],
  ignorePatterns: [
    'e2e/**',
    'test-results/**',
    'playwright-report/**',
    'coverage/**',
    '**/dist/**',
  ],
  coverageAnalysis: 'perTest',
  // Reuse per-mutant results across runs (CI caches reports/stryker-
  // incremental.json per workspace); changed files and the tests covering
  // them are always re-tested, so the score stays honest.
  incremental: true,
  // The default 5min dry-run cap kills full-suite runs on slower machines
  // (job-tracker's 600+ tests take >5min instrumented locally); CI finishes
  // in ~2min. 10 matches the jest testTimeout / stryker timeoutMS cap -
  // same "10" policy, different unit (this option is minutes).
  dryRunTimeoutMinutes: 10,
  thresholds: { high: 80, low: 60, break: 60 },
  tsconfigFile: 'tsconfig.json',
};
