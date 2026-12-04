// apps/almost-apply - CURRENT tree (pre-reorg). The board-centric target
// tree (src/boards, src/fill, src/messaging, src/api, src/ui, src/testkit)
// replaces this module when the reorganization lands.
export default {
  workspace: 'apps/almost-apply',
  dirs: [
    'e2e',
    'e2e/fixtures',
    'entrypoints',
    'entrypoints/options',
    'entrypoints/popup',
    'scripts',
    'src',
    'src/driver',
    'src/lib',
  ],
  files: [
    '.*',
    '*.md',
    '*.json',
    '*.ts',
    '*.tsx',
    '*.cjs',
    '*.mjs',
    'e2e/**/*.ts',
    'entrypoints/background.ts',
    'entrypoints/*.content.ts',
    'entrypoints/options/*',
    'entrypoints/popup/*',
    'scripts/*.mjs',
    'src/**/*.ts',
    'src/**/*.tsx',
    'src/**/*.json',
  ],
  forbid: { dirs: ['utils', 'helpers', 'common', 'misc'], files: [] },
};
