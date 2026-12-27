module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  restoreMocks: true,
  testTimeout: 30000,
  transform: {
    // TS6: ts-jest's per-file program needs explicit rootDir (TS5011);
    // diagnostics off - tsc -b still type-checks specs.
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', diagnostics: false },
    ],
  },
  testMatch: ['**/src/**/*.spec.{ts,tsx}'],
  testPathIgnorePatterns: ['<rootDir>/.stryker-tmp/'],
  modulePathIgnorePatterns: ['<rootDir>/.stryker-tmp/'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts'],
};
