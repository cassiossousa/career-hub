// Tests for scripts/check-logical-or-chains.mjs - run with
// `node --test scripts/check-logical-or-chains.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expectGateFail,
  expectGateOk,
  runGateOnTree,
} from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-logical-or-chains.mjs';

const runGate = (files) => runGateOnTree('or-chains-', SCRIPT, files);

test('pass: clean source tree', () => {
  const result = runGate({
    'apps/demo/src/index.ts': 'export const x = a || b || c;\n',
    'packages/ui/src/Button.tsx': 'export const y = a && b && c;\n',
  });
  expectGateOk(result);
  assert.match(result.stdout, /clean/);
});

test('falsification: 6-operand || chain fails with file:line', () => {
  const result = runGate({
    'apps/demo/src/index.ts': 'const value = a || b || c || d || e || f;\n',
  });
  expectGateFail(result, /index\.ts:1/);
  assert.match(result.stderr, /operands=6/);
});

test('pass: exactly 5 operands is at the limit', () => {
  const result = runGate({
    'apps/demo/src/index.ts': 'const value = a || b || c || d || e;\n',
  });
  expectGateOk(result);
});

test('pass: && and ?? chains are not counted', () => {
  const result = runGate({
    'apps/demo/src/index.ts':
      'const a = x && y && z && w && v && u;\n' +
      'const b = p ?? q ?? r ?? s ?? t ?? u;\n',
  });
  expectGateOk(result);
});

test('nested || groups inside && count independently', () => {
  // Two groups of 3 each - neither exceeds 5 even though the whole
  // expression has 6 truthy operands.
  const result = runGate({
    'apps/demo/src/index.ts': 'const ok = (a || b || c) && (d || e || f);\n',
  });
  expectGateOk(result);
});

test('falsification: parens flatten into the chain', () => {
  const result = runGate({
    'apps/demo/src/index.ts':
      'const value = a || (b || c) || (d || (e || f));\n',
  });
  expectGateFail(result, /operands=6/);
});

test('pass: generated and dependency dirs are not scanned', () => {
  const offending = 'export const v = a || b || c || d || e || f;\n';
  const result = runGate({
    'apps/demo/src/generated/api.ts': offending,
    'apps/demo/node_modules/pkg/index.js': offending,
    'apps/demo/.output/chunk.js': offending,
  });
  expectGateOk(result);
});
