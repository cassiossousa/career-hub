// Tests for scripts/check-tree.mjs - run with
// `node --test scripts/check-tree.spec.mjs`.
// CLI tests build throwaway git repos (same pattern as
// check-case-sensitivity.spec.mjs) with their own scripts/tree-rules/.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkWorkspace, matchGlob, partitionFiles } from './check-tree.mjs';

const SCRIPT = fileURLToPath(new URL('./check-tree.mjs', import.meta.url));

const SRC_TS_GLOB = 'src/**/*.ts';
const TINY_TS = 'export {};\n';
const ENV_NAME = '.env.example';

const DEMO_RULE = `export default {
  workspace: 'demo',
  dirs: ['src', 'src/widgets', 'src/widgets/*'],
  files: ['*.md', 'src/**/*.ts'],
  forbid: { dirs: ['utils'], files: [] },
};
`;

function makeRepo(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'tree-check-'));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  for (const [name, content] of Object.entries(files)) {
    const abs = path.join(dir, name);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  execFileSync('git', ['add', '-A'], { cwd: dir });
  return dir;
}

function runGate(cwd) {
  return spawnSync(process.execPath, [SCRIPT, '--root', cwd], {
    cwd,
    encoding: 'utf8',
  });
}

function repoWith(files) {
  return makeRepo({
    'scripts/tree-rules/demo.mjs': DEMO_RULE,
    'scripts/tree-rules/_root.mjs':
      "export default { workspace: '$root', dirs: ['scripts', 'scripts/tree-rules'], files: ['scripts/**/*.mjs'] };\n",
    ...files,
  });
}

// --- matchGlob unit cases -------------------------------------------------

test('matchGlob: * stays inside one segment, ** crosses segments', () => {
  assert.equal(matchGlob(SRC_TS_GLOB, 'src/a.ts'), true);
  assert.equal(matchGlob(SRC_TS_GLOB, 'src/deep/nested/a.ts'), true);
  assert.equal(matchGlob('src/*', 'src/a.ts'), true);
  assert.equal(matchGlob('src/*', 'src/deep/a.ts'), false);
  assert.equal(
    matchGlob('entrypoints/*.content.ts', 'entrypoints/x.content.ts'),
    true,
  );
  assert.equal(
    matchGlob('entrypoints/*.content.ts', 'entrypoints/x.ts'),
    false,
  );
  assert.equal(matchGlob('**/*.md', 'a/b/c.md'), true);
  assert.equal(matchGlob('scripts/*.mjs', 'scripts/tree-rules/x.mjs'), false);
});

test('matchGlob: literal dots are not wildcards', () => {
  assert.equal(matchGlob(ENV_NAME, ENV_NAME), true);
  assert.equal(matchGlob(ENV_NAME, 'xenv.example'), false);
});

// --- checkWorkspace unit cases ---------------------------------------------

const rule = {
  workspace: 'demo',
  dirs: ['src', 'src/widgets', 'src/widgets/*'],
  files: ['*.md', SRC_TS_GLOB],
  forbid: { dirs: ['utils'], files: [] },
};

test('checkWorkspace passes a conforming file set', () => {
  const violations = checkWorkspace(rule, [
    'README.md',
    'src/main.ts',
    'src/widgets/card/Card.ts',
  ]);
  assert.deepEqual(violations, []);
});

test('checkWorkspace flags unlisted dirs, files, and forbidden names', () => {
  const violations = checkWorkspace(rule, [
    'src/utils/helpers.ts', // dir 'src/utils' hits the forbid basename list
    'src/rogue.json', // allowed dir, but no files glob matches
    'data.json', // no files glob
  ]);
  const kinds = violations.map((v) => `${v.kind}:${v.path}`);
  assert.ok(kinds.includes('forbid-dir:src/utils'));
  assert.ok(kinds.includes('file:src/rogue.json'));
  assert.ok(kinds.includes('file:data.json'));
});

test('partitionFiles: workspace prefixes claim, $root takes the rest', () => {
  const rules = [
    { workspace: 'apps/a' },
    { workspace: 'apps/b' },
    { workspace: '$root' },
  ];
  const claims = partitionFiles(
    ['apps/a/x.ts', 'apps/b/y.ts', 'README.md', 'scripts/z.mjs'],
    rules,
  );
  assert.deepEqual(claims.get('apps/a'), ['x.ts']);
  assert.deepEqual(claims.get('apps/b'), ['y.ts']);
  assert.deepEqual(claims.get('$root'), ['README.md', 'scripts/z.mjs']);
});

// --- CLI tests --------------------------------------------------------------

test('pass: conforming fixture tree exits 0', () => {
  const dir = repoWith({
    'demo/README.md': '# demo\n',
    'demo/src/main.ts': TINY_TS,
  });
  try {
    const result = runGate(dir);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Tree check OK/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falsification: file in an unlisted directory fails', () => {
  const dir = repoWith({ 'demo/src/rogue/nested/x.ts': TINY_TS });
  try {
    const result = runGate(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /src\/rogue/);
    assert.match(result.stderr, /tree violation/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falsification: wrong file shape fails even in an allowed dir', () => {
  const dir = repoWith({ 'demo/src/data.json': '{}\n' });
  try {
    const result = runGate(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /src\/data\.json \(file\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falsification: forbidden directory name fails', () => {
  const dir = repoWith({ 'demo/src/utils/x.ts': TINY_TS });
  try {
    const result = runGate(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /forbid-dir/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('falsification: files outside every workspace fall to $root and fail', () => {
  const dir = repoWith({ 'unknown/app/x.ts': TINY_TS });
  try {
    const result = runGate(dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /\$root:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('pass: untracked files are invisible to the gate', () => {
  const dir = repoWith({ 'demo/src/main.ts': TINY_TS });
  try {
    writeFileSync(path.join(dir, 'demo/src/rogue.ts'), TINY_TS);
    const result = runGate(dir);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
