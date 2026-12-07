// Tests for scripts/prepushGates.mjs - run with
// `node --test scripts/prepushGates.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { VERIFY_ALL_STEPS, VERIFY_PUSH_STEPS } from '../verify-suites.mjs';
import { repoGates } from './pre-push-gates.mjs';

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

function gateNames(gates) {
  return gates.map((g) => g.name);
}

test('repoGates returns every expected gate on the real tree', () => {
  const names = gateNames(repoGates(REPO_ROOT));
  for (const expected of [
    'types (tsc -b)',
    'case-sensitivity',
    'env-vars',
    'api-mocks',
    'mock-contract',
    'vocab',
    'data-literals',
    'new-code-tests',
    'ascii',
    'orchestration',
    'script-triggers',
    'clones (jscpd)',
    'bloat (depcruise)',
    'api-contract-source',
    'slot-rules-source',
  ]) {
    assert.ok(names.includes(expected), `missing gate: ${expected}`);
  }
});

test('every gate carries an argv and the root as cwd', () => {
  for (const gate of repoGates(REPO_ROOT)) {
    assert.ok(Array.isArray(gate.argv) && gate.argv.length > 1);
    assert.equal(gate.cwd, REPO_ROOT);
  }
});

test('script-trigger discovery runs before push, not in verification suites', () => {
  assert.ok(gateNames(repoGates(REPO_ROOT)).includes('script-triggers'));
  assert.ok(
    ![...VERIFY_ALL_STEPS, ...VERIFY_PUSH_STEPS].some(
      (step) => step.name === 'check-script-triggers',
    ),
  );
});

test('gates referencing absent scripts are skipped on a foreign tree', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'pregates-'));
  try {
    const names = gateNames(repoGates(root));
    // Only node_modules-resident tools and relative-path scan roots survive
    // the existsSync filter on an empty tree.
    assert.deepEqual(names.toSorted(), [
      'case-sensitivity',
      'clones (jscpd)',
      'types (tsc -b)',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
