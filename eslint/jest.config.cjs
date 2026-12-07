module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  restoreMocks: true,
  testMatch: ['**/*.spec.ts'],
  testPathIgnorePatterns: ['<rootDir>/dist/'],
  collectCoverageFrom: [
    '<rootDir>/index.ts',
    '<rootDir>/rules/**/*.ts',
    '!**/*.d.ts',
    '!**/*.spec.ts',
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
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', diagnostics: false },
    ],
  },
};
