#!/usr/bin/env node
/**
 * Syncs the shared apply slot-rules contract into this app.
 *
 * The backend repo (`job-tracker-api`) is the single source of truth: its
 * `domain/apply_slot_rules.json` is the canonical ordered pattern -> slot
 * table (first match wins) plus per-slot exclusion terms, consumed by both
 * the API and this extension's `fillEngine.ts`. This script mirrors that
 * file byte-for-byte into `src/lib/applySlotRules.json`, which TypeScript
 * imports via `resolveJsonModule`.
 *
 * Usage:
 *   node scripts/sync-slot-rules.mjs                 # sync from sibling repo
 *   node scripts/sync-slot-rules.mjs --from <path>   # sync from an explicit file
 *   node scripts/sync-slot-rules.mjs --api-repo <path-to-job-tracker-api>
 *   node scripts/sync-slot-rules.mjs --check         # verify committed copy is fresh
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_ROOT = fileURLToPath(new URL('..', import.meta.url));
const REPO_ROOT = join(APP_ROOT, '..', '..');
const TARGET = join(APP_ROOT, 'src', 'lib', 'applySlotRules.json');
// The contract lives in the backend domain layer — the path is part of the
// contract, so --api-repo only swaps the checkout root, not the suffix.
const RELATIVE_IN_API_REPO = join(
  'src',
  'job_tracker_api',
  'domain',
  'apply_slot_rules.json',
);
// career-hub and job-tracker-api are sibling checkouts under the same parent.
const DEFAULT_SOURCE = join(
  REPO_ROOT,
  '..',
  'job-tracker-api',
  RELATIVE_IN_API_REPO,
);

function parseArgs(argv) {
  const args = { check: false, from: null, apiRepo: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') {
      args.check = true;
    } else if (arg === '--from' || arg === '--api-repo') {
      i += 1;
      if (arg === '--from') {
        args.from = argv[i];
      } else {
        args.apiRepo = argv[i];
      }
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return args;
}

function resolveSource(args) {
  if (args.from) return args.from;
  if (args.apiRepo) {
    return args.apiRepo.endsWith('.json')
      ? args.apiRepo
      : join(args.apiRepo, RELATIVE_IN_API_REPO);
  }
  return DEFAULT_SOURCE;
}

const args = parseArgs(process.argv.slice(2));
const source = resolveSource(args);
const spec = readFileSync(source);

if (args.check) {
  let expected;
  try {
    expected = readFileSync(TARGET);
  } catch {
    console.error(`src/lib/applySlotRules.json is missing: ${TARGET}`);
    process.exit(1);
  }
  if (!expected.equals(spec)) {
    console.error(`src/lib/applySlotRules.json is stale: ${TARGET}`);
    console.error(
      '\nSlot-rules contract is stale. Run `npm run sync:slot-rules` ' +
        '(source: ' +
        source +
        ') and commit the result.',
    );
    process.exit(1);
  }
  console.log('Slot-rules contract is up to date.');
} else {
  mkdirSync(join(APP_ROOT, 'src', 'lib'), { recursive: true });
  writeFileSync(TARGET, spec);
  console.log(`Synced slot-rules contract from ${source}`);
}
