module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  restoreMocks: true,
  // DOM specs await real settle/poll timers; match job-tracker's headroom
  // so verify-all's parallel load can't flake 5s-default timeouts.
  testTimeout: 30000,
  transform: {
    // TS6: ts-jest's per-file program needs explicit rootDir (TS5011);
    // diagnostics off - tsc -b still type-checks specs.
    '^.+\\.(ts|tsx)$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', diagnostics: false },
    ],
  },
  // Discovery is pinned to src/ via a rootDir-free glob: Stryker's jest
  // runner re-roots into .stryker-tmp/sandbox-*, where <rootDir>-based
  // testMatch stops matching. '**/src/**' also keeps stale sandbox copies
  // out via the ignore patterns below.
  testMatch: ['**/src/**/*.spec.{ts,tsx}'],
  testPathIgnorePatterns: ['<rootDir>/e2e/', '<rootDir>/.stryker-tmp/'],
  modulePathIgnorePatterns: ['<rootDir>/.stryker-tmp/'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts', '!src/test/**'],
  moduleNameMapper: {
    // 'wxt/browser' resolves to the shared testkit mock for every spec -
    // specs needing a custom shape still override with their own jest.mock.
    '^wxt/browser$': '<rootDir>/src/testkit/browser.mock.ts',
    // Pin React to this workspace's nested v19 copy - the hoisted root
    // react is v18 and a second copy breaks the hooks dispatcher.
    '^react-dom$': '<rootDir>/node_modules/react-dom',
    '^react-dom/(.*)$': '<rootDir>/node_modules/react-dom/$1',
    '^react$': '<rootDir>/node_modules/react',
    '^react/(.*)$': '<rootDir>/node_modules/react/$1',
    // @career-hub/ui FlagIcon imports flag-icons SVGs as URLs.
    '\\.svg$': '<rootDir>/src/testkit/svgMock.ts',
  },
};
