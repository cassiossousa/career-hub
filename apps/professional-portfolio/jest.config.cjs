module.exports = {
  rootDir: __dirname,
  testEnvironment: 'jsdom',
  restoreMocks: true,
  // Match job-tracker/almost-apply: verify-all's parallel load can push
  // jsdom suites past the 5s default and flake coverage runs.
  testTimeout: 30000,
  setupFilesAfterEnv: ['<rootDir>/setupTests.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '/app/env$': '<rootDir>/src/test/env.ts',
    '\\.svg$': '<rootDir>/src/test/svgMock.ts',
  },
  transform: {
    // TS6: ts-jest's per-file program needs explicit rootDir (TS5011);
    // diagnostics off - tsc -b still type-checks specs.
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', diagnostics: false },
    ],
  },
  testMatch: ['**/*.(test|spec).(ts|tsx)'],
  testPathIgnorePatterns: ['<rootDir>/e2e/', '<rootDir>/.stryker-tmp/'],
  modulePathIgnorePatterns: ['<rootDir>/.stryker-tmp/'],
  collectCoverageFrom: [
    '<rootDir>/src/**/*.(ts|tsx)',
    '!**/*.d.ts',
    '!**/node_modules/**',
    // Entry bootstrap and theme config are verified by build + e2e, not unit tests.
    '!<rootDir>/src/main.tsx',
    '!<rootDir>/src/app/theme.ts',
    // Reads import.meta.env, which ts-jest cannot execute; specs mock it.
    '!<rootDir>/src/app/env.ts',
  ],
  // Single package-wide floor (same shape as job-tracker and packages/ui);
  // raise it as coverage improves - never lower it to pass.
  coverageThreshold: {
    global: {
      statements: 95,
      branches: 90,
      functions: 95,
      lines: 95,
    },
  },
};
