// Tests for scripts/check-ascii.mjs - run with
// `node --test scripts/check-ascii.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeTmpRoot, runScript } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-ascii.mjs';
const EM_DASH = '—';
const ARROW = '→';
const ELLIPSIS = '…';

function runGate(root) {
  return runScript(root, SCRIPT);
}

test('pass: clean ASCII source tree', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.ts': 'export const x = "plain ascii - ok";\n',
    'packages/ui/src/Button.tsx': 'export const y = 1;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /clean/);
});

test('pass: non-ASCII letters are allowed (accents)', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/i18n.ts': 'export const s = "configuracao e acentuacao";\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('falsification: em dash fails with file:line and codepoint', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.ts': `export const s = "a${EM_DASH}b";\n`,
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index\.ts count=1/);
  assert.match(result.stderr, /index\.ts:1:20 U\+2014/);
});

test('falsification: arrow and ellipsis each count', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.ts': `// a ${ARROW} b\nexport const s = "wait${ELLIPSIS}";\n`,
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /index\.ts count=2/);
});

test('falsification: emoji fails', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.tsx':
      'export const el = <span>{"hi \u{1F44D}"}</span>;\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
});

test('pass: file at baseline count is accepted', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.ts': `export const s = "a${EM_DASH}b";\n`,
    'scripts/ascii-baseline.txt': 'apps/demo/src/index.ts=1\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('falsification: count above baseline fails', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.ts': `export const s = "a${EM_DASH}b${ARROW}c";\n`,
    'scripts/ascii-baseline.txt': 'apps/demo/src/index.ts=1\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /count=2 \(baseline 1\)/);
});

test('pass: count below baseline warns to shrink but exits 0', () => {
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/index.ts': `export const s = "a${EM_DASH}b";\n`,
    'scripts/ascii-baseline.txt': 'apps/demo/src/index.ts=5\n',
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /shrink the baseline/);
});

test('pass: generated and dependency dirs are not scanned', () => {
  const offending = `export const s = "a${EM_DASH}b";\n`;
  const root = makeTmpRoot('ascii-', {
    'apps/demo/src/generated/api.ts': offending,
    'apps/demo/node_modules/pkg/index.js': offending,
    'apps/demo/.output/chunk.js': offending,
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});
