// Shared --from/--api-repo/--check argument parsing and sibling-repo source
// resolution for the scripts that mirror artifacts out of job-tracker-api
// (apps/job-tracker/scripts/sync-api-contract.mjs,
// apps/almost-apply/scripts/sync-slot-rules.mjs). Keeping one parser stops
// the two syncs from drifting on flag handling.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// App sync scripts live at apps/<app>/scripts/ - one level below the app
// root, two below the monorepo root.
export function appRoots(moduleUrl) {
  const appRoot = fileURLToPath(new URL('..', moduleUrl));
  return { appRoot, repoRoot: join(appRoot, '..', '..') };
}

// career-hub and job-tracker-api are sibling checkouts under the same
// parent directory.
export function defaultApiRepoSource(repoRoot, apiRelativePath) {
  return join(repoRoot, '..', 'job-tracker-api', apiRelativePath);
}

const VALUE_FLAGS = new Map([
  ['--from', 'from'],
  ['--api-repo', 'apiRepo'],
  ['--app-root', 'appRoot'],
]);

const INLINE_VALUE_FLAGS = new Map([
  ['--from', 'from'],
  ['--api-repo', 'apiRepo'],
  ['--app-root', 'appRoot'],
]);

export function parseContractSyncArgs(argv) {
  const args = { check: false, from: null, apiRepo: null, appRoot: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const key = VALUE_FLAGS.get(arg);
    const inline = INLINE_VALUE_FLAGS.get(arg.split('=')[0]);
    if (arg === '--check') {
      args.check = true;
    } else if (key) {
      i += 1;
      args[key] = argv[i];
    } else if (inline && arg.includes('=')) {
      args[inline] = arg.slice(arg.indexOf('=') + 1);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

// --api-repo takes either the repo checkout root (the contract path is
// appended) or a direct file path ending in .json.
export function resolveContractSource(
  args,
  { apiRelativePath, defaultSource },
) {
  if (args.from) return args.from;
  if (args.apiRepo) {
    return args.apiRepo.endsWith('.json')
      ? args.apiRepo
      : join(args.apiRepo, apiRelativePath);
  }
  return defaultSource;
}
