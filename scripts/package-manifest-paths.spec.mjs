import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { packageManifestPaths } from './package-manifest-paths.mjs';

test('returns root and alphabetized workspace manifests', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'package-manifests-'));
  try {
    writeFileSync(path.join(root, 'package.json'), '{}');
    assert.deepEqual(packageManifestPaths(root), [
      path.join(root, 'package.json'),
    ]);

    mkdirSync(path.join(root, 'apps', 'sample-app'), { recursive: true });
    mkdirSync(path.join(root, 'packages', 'ui'), { recursive: true });
    writeFileSync(path.join(root, 'apps', 'README.md'), 'not a workspace');
    assert.deepEqual(packageManifestPaths(root), [
      path.join(root, 'package.json'),
      path.join(root, 'apps', 'sample-app', 'package.json'),
      path.join(root, 'packages', 'ui', 'package.json'),
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
