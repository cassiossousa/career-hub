// Tests for scripts/package-vercel.mjs - run with
// `node --test scripts/package-vercel.spec.mjs`.
// The script takes `--root=<dir>` so fixtures live in a tmp tree.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './repo-root.mjs';
import { makeTmpRoot } from './spec-helpers.mjs';

const SCRIPT = path.join(ROOT, 'scripts', 'package-vercel.mjs');
const INDEX_HTML = '/index.html';

function fixtureApp(vercelJson, distFiles = { 'index.html': '<h1>app</h1>' }) {
  const files = {
    'apps/demo/vercel.json': JSON.stringify(vercelJson),
  };
  for (const [name, content] of Object.entries(distFiles)) {
    files[`apps/demo/dist/${name}`] = content;
  }
  return makeTmpRoot('vercel-pkg-', files);
}

function runPackage(root, app = 'demo') {
  return spawnSync(process.execPath, [SCRIPT, `--root=${root}`, app], {
    encoding: 'utf8',
  });
}

const outputJson = (root) =>
  JSON.parse(
    readFileSync(
      path.join(root, 'apps', 'demo', '.vercel', 'output', 'config.json'),
      'utf8',
    ),
  );

test('pass: dist is copied to static and SPA fallback becomes a route', () => {
  const root = fixtureApp({
    rewrites: [{ source: '/app/(.*)', destination: INDEX_HTML }],
  });
  const result = runPackage(root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    existsSync(
      path.join(
        root,
        'apps',
        'demo',
        '.vercel',
        'output',
        'static',
        'index.html',
      ),
    ),
    true,
  );
  const config = outputJson(root);
  assert.equal(config.version, 3);
  assert.deepEqual(config.routes, [
    { handle: 'filesystem' },
    { src: '/app/(.*)', dest: INDEX_HTML },
  ]);
});

test('pass: early rewrites are emitted before the filesystem handle', () => {
  const root = fixtureApp({
    rewrites: [
      { source: '/api/(.*)', destination: 'https://api.example.com/$1' },
      { source: '/(.*)', destination: INDEX_HTML },
    ],
  });
  const result = runPackage(root);
  assert.equal(result.status, 0, result.stderr);
  const config = outputJson(root);
  assert.deepEqual(config.routes, [
    { src: '/api/(.*)', dest: 'https://api.example.com/$1' },
    { handle: 'filesystem' },
    { src: '/(.*)', dest: INDEX_HTML },
  ]);
});

test('falsification: missing dist build output fails', () => {
  const root = makeTmpRoot('vercel-pkg-empty-', {
    'apps/demo/vercel.json': JSON.stringify({ rewrites: [] }),
  });
  const result = runPackage(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing build output for demo/);
});

test('falsification: two SPA fallback rewrites fail', () => {
  const root = fixtureApp({
    rewrites: [
      { source: '/a', destination: INDEX_HTML },
      { source: '/b', destination: INDEX_HTML },
    ],
  });
  const result = runPackage(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /at most one SPA fallback/);
});

test('falsification: rewrite without destination fails', () => {
  const root = fixtureApp({ rewrites: [{ source: '/a' }] });
  const result = runPackage(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Invalid rewrite entry/);
});
