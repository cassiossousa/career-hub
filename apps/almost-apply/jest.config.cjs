module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  restoreMocks: true,
  transform: {
    // TS6: ts-jest's per-file program needs explicit rootDir (TS5011);
    // diagnostics off — tsc -b still type-checks specs.
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', diagnostics: false },
    ],
  },
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
};
