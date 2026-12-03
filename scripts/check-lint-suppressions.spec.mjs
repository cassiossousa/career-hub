// Tests for scripts/check-lint-suppressions.mjs - run with
// `node --test scripts/check-lint-suppressions.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeTmpRoot, runScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-lint-suppressions.mjs';

function makeRoot(files) {
  return makeTmpRoot('lint-suppressions-', files);
}

function runGate(root) {
  return runScript(root, SCRIPT);
}

test('pass: clean source tree', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts': 'export const x = 1;\n',
    'packages/ui/src/Button.tsx':
      'export function Button() {\n  return null;\n}\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /clean/);
});

test('falsification: eslint-disable comment fails the gate', () => {
  const root = makeRoot({
    'apps/demo/src/index.ts':
      'const x = 1;\n// eslint-disable-next-line no-console\nconsole.log(x);\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index\.ts:2/);
});

test('falsification: @ts-expect-error and biome-ignore fail', () => {
  const root = makeRoot({
    'apps/demo/src/a.ts':
      '// @ts-expect-error upstream types\nexport const a = 1;\n',
    'packages/ui/src/b.ts':
      '// biome-ignore lint/style/useConst: reason\nexport const b = 2;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /a\.ts:1/);
  assert.match(result.stderr, /b\.ts:1/);
});

test('falsification: suppression inside nested dirs still caught', () => {
  const root = makeRoot({
    'apps/demo/e2e/smoke.spec.ts':
      'test("x", () => {\n  // prettier-ignore\n  expect(1).toBe(1);\n});\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /smoke\.spec\.ts:2/);
});

test('pass: vendored mockServiceWorker.js is allowlisted', () => {
  const root = makeRoot({
    'apps/job-tracker/public/mockServiceWorker.js': '/* eslint-disable */\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('pass: generated and dependency dirs are not scanned', () => {
  const root = makeRoot({
    'apps/demo/src/generated/api.ts': '// @ts-nocheck\nexport {}\n',
    'apps/demo/node_modules/pkg/index.js': '// eslint-disable\n',
    'apps/demo/.output/chunk.js': '// oxlint-disable\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});
