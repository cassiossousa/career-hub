// apps/almost-apply - board-centric vertical slices. `src/boards/*` is
// self-registering: a new board dir (driver.ts + spec) needs no rule edit
// (scaffolded by scripts/new-board.mjs). `src/ui/*` likewise groups the
// popup/options surfaces.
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
    'src/agent',
    'src/api',
    'src/boards',
    'src/boards/*',
    'src/fill',
    'src/messaging',
    'src/testkit',
    'src/ui',
    'src/ui/*',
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
