module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  restoreMocks: true,
  testMatch: ['**/*.spec.{ts,tsx}'],
  testPathIgnorePatterns: ['<rootDir>/dist/'],
  setupFilesAfterEnv: ['@testing-library/jest-dom'],
  // Coverage measures the tested surface: testkit.ts is jest-globals spec
  // infrastructure (like ui's testkit/) and index.ts is a re-export barrel.
  collectCoverageFrom: [
    '<rootDir>/*.ts',
    '<rootDir>/*.tsx',
    '!**/*.d.ts',
    '!**/*.spec.{ts,tsx}',
    '!**/index.ts',
    '!testkit.ts',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 90,
      lines: 90,
      statements: 90,
    },
  },
  transform: {
    // TS6: ts-jest's per-file program needs explicit rootDir (TS5011);
    // diagnostics off - tsc -b still type-checks specs.
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', diagnostics: false },
    ],
  },
};
