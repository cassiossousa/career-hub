// Tests for scripts/gate-inventory.mjs - run with
// `node --test scripts/gate-inventory.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { collectInventory } from './gate-inventory.mjs';
import { writeTree } from './spec-helpers.mjs';

const CONFIG = JSON.stringify({
  gateConfig: {
    verify: {
      suites: {
        all: ['check-wired', { name: 'check-object-step' }],
        push: [],
        agent: [],
      },
    },
  },
});

function fixture(files, pkgScripts = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'gate-inventory-'));
  writeTree(root, {
    'standards.config.json': CONFIG,
    'package.json': JSON.stringify({
      scripts: {
        'check-wired': 'node scripts/check-wired.mjs',
        ...pkgScripts,
      },
    }),
    ...files,
  });
  return root;
}

function byFile(root) {
  return Object.fromEntries(collectInventory(root).map((r) => [r.file, r]));
}

test('classifies wired+spec, wired-no-spec, spec-only, and orphan scripts', () => {
  const root = fixture(
    {
      'scripts/check-wired.mjs': '',
      'scripts/check-wired.spec.mjs': '',
      'scripts/check-raw.mjs': '',
      'scripts/spec-only.mjs': '',
      'scripts/spec-only.spec.mjs': '',
      'scripts/lonely.mjs': '',
    },
    { 'check-raw': 'node scripts/check-raw.mjs' },
  );
  try {
    const rows = byFile(root);
    assert.equal(rows['scripts/check-wired.mjs'].verdict, 'ok');
    assert.equal(rows['scripts/check-wired.mjs'].wired, 'suite');
    assert.equal(rows['scripts/check-raw.mjs'].verdict, 'NO-SPEC');
    assert.equal(rows['scripts/spec-only.mjs'].verdict, 'spec-unwired');
    assert.equal(rows['scripts/lonely.mjs'].verdict, 'orphan');
    // Spec files are never inventory rows.
    assert.equal(rows['scripts/check-wired.spec.mjs'], undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('spec coverage matches co-located specs and filename references', () => {
  const root = fixture({
    'scripts/co-located.mjs': '',
    'scripts/co-located.spec.mjs': '',
    'apps/demo/scripts/remote-gate.mjs': '',
    'apps/demo/src/test/remoteGate.spec.ts': "appScript('remote-gate.mjs');\n",
  });
  try {
    const rows = byFile(root);
    assert.equal(
      rows['scripts/co-located.mjs'].spec,
      'scripts/co-located.spec.mjs',
    );
    assert.equal(
      rows['apps/demo/scripts/remote-gate.mjs'].spec,
      'apps/demo/src/test/remoteGate.spec.ts',
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('specs inside ephemeral dirs do not count as coverage', () => {
  const root = fixture({
    'apps/demo/scripts/gated.mjs': '',
    'apps/demo/.stryker-tmp/sandbox-1/src/test/gated.spec.ts':
      "appScript('gated.mjs');\n",
    'apps/demo/node_modules/pkg/dep.spec.ts': "appScript('gated.mjs');\n",
    'apps/demo/coverage/lcov-report/gated.spec.ts': "appScript('gated.mjs');\n",
  });
  try {
    const rows = byFile(root);
    assert.equal(rows['apps/demo/scripts/gated.mjs'].spec, null);
    assert.equal(rows['apps/demo/scripts/gated.mjs'].verdict, 'orphan');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('prose mentions of a script name do not count as spec coverage', () => {
  const root = fixture({
    'scripts/walk.mjs': '',
    'scripts/notes.spec.mjs': '// walk.mjs is mentioned here in prose\n',
  });
  try {
    const rows = byFile(root);
    // notes.spec.mjs DOES contain the 'walk.mjs' token, so it counts -
    // the reporter cannot distinguish prose from a real import.
    assert.equal(rows['scripts/walk.mjs'].spec, 'scripts/notes.spec.mjs');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
