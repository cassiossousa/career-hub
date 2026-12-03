// Tests for scripts/check-or-chains.mjs — run with
// `node --test scripts/check-or-chains.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeTmpRoot, runScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-or-chains.mjs';

function makeRoot(files) {
  return makeTmpRoot('or-chains-', files);
}

function runGate(root) {
  return runScript(root, SCRIPT);
}

test('pass: clean source tree', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts': 'export const x = a || b || c;\n',
    'packages/ui/src/Button.tsx': 'export const y = a && b && c;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /clean/);
});

test('falsification: 6-operand || chain fails with file:line', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts': 'const value = a || b || c || d || e || f;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index\.ts:1/);
  assert.match(result.stderr, /operands=6/);
});

test('pass: exactly 5 operands is at the limit', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts': 'const value = a || b || c || d || e;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('pass: && and ?? chains are not counted', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts':
      'const a = x && y && z && w && v && u;\n' +
      'const b = p ?? q ?? r ?? s ?? t ?? u;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('nested || groups inside && count independently', () => {
  // Two groups of 3 each — neither exceeds 5 even though the whole
  // expression has 6 truthy operands.
  const root = makeRoot({
    'apps/demo/src/index.ts': 'const ok = (a || b || c) && (d || e || f);\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('falsification: parens flatten into the chain', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts':
      'const value = a || (b || c) || (d || (e || f));\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /operands=6/);
});

test('pass: generated and dependency dirs are not scanned', () => {
  const offending = 'export const v = a || b || c || d || e || f;\n';
  const root = makeRoot({
    'apps/demo/src/generated/api.ts': offending,
    'apps/demo/node_modules/pkg/index.js': offending,
    'apps/demo/.output/chunk.js': offending,
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});
