// Tests for scripts/check-data-literals.mjs — run with
// `node --test scripts/check-data-literals.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeTmpRoot, runScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-data-literals.mjs';
const BASELINE = 'scripts/data-literals-baseline.txt';

const BIG_ARRAY =
  'const BIG = [' +
  Array.from({ length: 16 }, (_, i) => `"item${i}"`).join(', ') +
  '];\n';

function makeRoot(files, baseline) {
  const all = { ...files };
  if (baseline !== undefined) all[BASELINE] = baseline;
  return makeTmpRoot('data-literals-', all);
}

function runGate(root) {
  return runScript(root, SCRIPT);
}

test('pass: clean source tree with no literals over the limit', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts': 'export const x = [1, 2, 3];\n',
    'packages/ui/src/Button.tsx': 'export const y = { a: 1 };\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /clean/);
});

test('falsification: module-level array over 15 elements fails', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts': BIG_ARRAY,
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index\.ts count=1/);
});

test('pass: nested/function-local literal is exempt', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts':
      'export function build() {\n' +
      '  const inner = [' +
      Array.from({ length: 20 }, (_, i) => i).join(', ') +
      '];\n' +
      '  return inner;\n' +
      '}\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('pass: exactly 15 elements is at the limit', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts':
      'const EXACT = [' +
      Array.from({ length: 15 }, (_, i) => i).join(', ') +
      '];\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('falsification: module-level object literal over 15 props fails', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts':
      'export const MAP = {' +
      Array.from({ length: 16 }, (_, i) => `k${i}: ${i}`).join(', ') +
      '};\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index\.ts count=1/);
});

test('falsification: count above baseline fails', () => {
  const root = makeRoot(
    { 'apps/demo/src/index.ts': BIG_ARRAY + BIG_ARRAY.replace('BIG', 'BIG2') },
    'apps/demo/src/index.ts=1\n',
  );
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /count=2 \(baseline 1\)/);
});

test('pass: count at baseline passes', () => {
  const root = makeRoot(
    { 'apps/demo/src/index.ts': BIG_ARRAY },
    'apps/demo/src/index.ts=1\n',
  );
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('pass: count below baseline prints shrink note but exits 0', () => {
  const root = makeRoot(
    { 'apps/demo/src/index.ts': 'export const x = 1;\n' },
    'apps/demo/src/index.ts=2\n',
  );
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /shrink the baseline/);
});

test('pass: exempt dirs and spec/d.ts files are not scanned', () => {
  const root = makeRoot({
    'apps/demo/src/i18n/locales/en.ts': BIG_ARRAY,
    'apps/demo/src/data/snapshot.ts': BIG_ARRAY,
    'apps/demo/src/contract/api.ts': BIG_ARRAY,
    'apps/demo/src/mocks/handlers.ts': BIG_ARRAY,
    'apps/demo/src/generated/types.ts': BIG_ARRAY,
    'apps/demo/src/testkit/helpers.ts': BIG_ARRAY,
    'apps/demo/src/index.spec.ts': BIG_ARRAY,
    'apps/demo/src/types.d.ts': BIG_ARRAY,
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});
