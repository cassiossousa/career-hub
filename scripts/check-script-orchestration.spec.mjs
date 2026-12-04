// Tests for scripts/check-script-orchestration.mjs - run with
// `node --test scripts/check-script-orchestration.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { findOrchestrationViolations } from './check-script-orchestration.mjs';

function fixturePackage(root, script) {
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({
      scripts: { 'verify:test': script },
    }),
  );
  mkdirSync(path.join(root, 'scripts'));
}

test('passes a shared-orchestrator-only fixture', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'orchestration-pass-'));
  try {
    fixturePackage(root, 'node scripts/verify-test.mjs');
    writeFileSync(
      path.join(root, 'scripts', 'verify-test.mjs'),
      "import './script-orchestrator.mjs';\n",
    );
    assert.deepEqual(findOrchestrationViolations(root), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('falsifies direct child_process orchestration', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'orchestration-fail-'));
  try {
    fixturePackage(root, 'node scripts/verify-test.mjs');
    writeFileSync(
      path.join(root, 'scripts', 'verify-test.mjs'),
      "import { spawn } from 'node:child_process';\nspawn('npm');\n",
    );
    assert.ok(findOrchestrationViolations(root).length > 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('falsifies a shell-chained verify package script', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'orchestration-chain-'));
  try {
    fixturePackage(root, 'node scripts/a.mjs && node scripts/b.mjs');
    assert.ok(
      findOrchestrationViolations(root).some((entry) =>
        entry.includes('shell-chained verify script'),
      ),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
