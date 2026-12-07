import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createLogger } from './logger.mjs';
import { resolveRootArg, workspaceDirs } from './repo-root.mjs';

// Clone gate: jscpd over the same source dirs as the historical
// `check-duplicate-code` npm script, PLUS workspace config files (playwright /
// jest / stryker / vite configs, tsconfig.json, depcruise configs) and the
// shared config/ bases. jscpd takes explicit paths only - no globs - so
// this script enumerates them; npm-script glob expansion is not portable
// to Windows cmd.

const log = createLogger('check-duplicate-code');
const ROOT = resolveRootArg();

const SCAN_DIRS = [
  'apps/professional-portfolio/src',
  'apps/professional-portfolio/e2e',
  'apps/professional-portfolio/scripts',
  'apps/job-tracker/src',
  'apps/job-tracker/e2e',
  'apps/almost-apply/src',
  'apps/almost-apply/e2e',
  'packages/ui',
  'packages/i18n',
  'eslint',
  'scripts',
  'orchestrators',
  'config',
];

// tsconfig.json excluded: app tsconfigs are thin `extends` wiring whose
// include/exclude/paths tails are identical by convention, and JSON has no
// composition mechanism to dedupe them further (shared strictness already
// lives in tsconfig.base.json).
const CONFIG_FILE_NAMES = [
  'playwright.config.ts',
  'jest.config.cjs',
  'stryker.config.mjs',
  'stryker.core.config.mjs',
  'vite.config.ts',
  '.dependency-cruiser.cjs',
];

// Config files sitting at workspace roots - the clone-prone set that lives
// outside the scanned src/e2e/scripts dirs.
export function configFiles(root) {
  const files = [];
  for (const dir of workspaceDirs(root)) {
    for (const name of CONFIG_FILE_NAMES) {
      const rel = path.join(dir, name);
      if (existsSync(path.join(root, rel))) files.push(rel);
    }
  }
  return files;
}

export function scanPaths(root) {
  return [
    ...SCAN_DIRS.filter((dir) => existsSync(path.join(root, dir))),
    ...configFiles(root),
  ];
}

function main() {
  const require = createRequire(import.meta.url);
  const jscpdBin = require.resolve('jscpd/run-jscpd.js');
  const result = spawnSync(
    process.execPath,
    [
      jscpdBin,
      ...scanPaths(ROOT),
      '--min-lines',
      '5',
      '--min-tokens',
      '40',
      '--ignore',
      '**/services/api/generated/**',
      '--ignore',
      '**/data/portfolio.snapshot.*.json',
      '--reporters',
      'console',
      '--exit-code',
      '1',
    ],
    { cwd: ROOT, stdio: 'inherit' },
  );
  if (result.error) {
    log.error(
      `check-duplicate-code: failed to run jscpd - ${result.error.message}`,
    );
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

const invokedAsScript =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedAsScript) main();
