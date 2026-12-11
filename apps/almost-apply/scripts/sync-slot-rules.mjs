#!/usr/bin/env node
/**
 * Syncs the shared apply slot-rules contract into this app.
 *
 * The backend repo (`job-tracker-api`) is the single source of truth: its
 * `domain/apply_slot_rules.json` is the canonical ordered pattern -> slot
 * table (first match wins) plus per-slot exclusion terms, consumed by both
 * the API and this extension's `fill/slots.ts`. This script mirrors that
 * file byte-for-byte into `src/fill/rules.json`, which TypeScript
 * imports via `resolveJsonModule`.
 *
 * Usage:
 *   node scripts/sync-slot-rules.mjs                 # sync from sibling repo
 *   node scripts/sync-slot-rules.mjs --from <path>   # sync from an explicit file
 *   node scripts/sync-slot-rules.mjs --api-repo <path-to-job-tracker-api>
 *   node scripts/sync-slot-rules.mjs --check         # verify committed copy is fresh
 *   node scripts/sync-slot-rules.mjs --app-root <dir> # point the target at a fixture tree
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  appRoots,
  defaultApiRepoSource,
  parseContractSyncArgs,
  resolveContractSource,
} from '../../../scripts/job-tracker-api-source.mjs';

// The contract lives in the backend domain layer - the path is part of the
// contract, so --api-repo only swaps the checkout root, not the suffix.
const RELATIVE_IN_API_REPO = join(
  'src',
  'job_tracker_api',
  'domain',
  'apply_slot_rules.json',
);

const args = parseContractSyncArgs(process.argv.slice(2));
// --app-root points the sync target at a fixture tree (falsification specs);
// REPO_ROOT stays the real checkout so the default sibling-repo source and
// any tooling paths keep resolving.
const { appRoot: DEFAULT_APP_ROOT, repoRoot: REPO_ROOT } = appRoots(
  import.meta.url,
);
const APP_ROOT = args.appRoot ? resolve(args.appRoot) : DEFAULT_APP_ROOT;
const TARGET = join(APP_ROOT, 'src', 'fill', 'rules.json');
const DEFAULT_SOURCE = defaultApiRepoSource(REPO_ROOT, RELATIVE_IN_API_REPO);
const source = resolveContractSource(args, {
  apiRelativePath: RELATIVE_IN_API_REPO,
  defaultSource: DEFAULT_SOURCE,
});
const spec = readFileSync(source);

if (args.check) {
  let expected;
  try {
    expected = readFileSync(TARGET);
  } catch {
    console.error(`src/fill/rules.json is missing: ${TARGET}`);
    process.exit(1);
  }
  if (!expected.equals(spec)) {
    console.error(`src/fill/rules.json is stale: ${TARGET}`);
    console.error(
      '\nSlot-rules contract is stale. Run `npm run sync-slot-rules` ' +
        '(source: ' +
        source +
        ') and commit the result.',
    );
    process.exit(1);
  }
  console.log('Slot-rules contract is up to date.');
} else {
  mkdirSync(join(APP_ROOT, 'src', 'fill'), { recursive: true });
  writeFileSync(TARGET, spec);
  console.log(`Synced slot-rules contract from ${source}`);
}
