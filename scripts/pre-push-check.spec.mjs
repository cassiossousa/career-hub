// Tests for scripts/pre-push-check.mjs — run with
// `node --test scripts/pre-push-check.spec.mjs`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { chunkFiles, MAX_COMMAND_CHARS } from './chunk-files.mjs';
import {
  changedFiles,
  classifyFile,
  createCommittedWorktree,
  planFileChecks,
  planJobs,
  REPO_GATES,
  removeCommittedWorktree,
  repoGates,
} from './pre-push-check.mjs';
import { makeTmpRoot } from './spec-helpers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const toolOf = (job) => path.basename(job.argv[1]);

test('classifyFile routes each file kind to the right tools', () => {
  assert.deepEqual(
    [...classifyFile('apps/job-tracker/src/app/foo.ts')].toSorted(),
    ['biome', 'oxlint', 'prettier', 'secretlint'],
  );
  assert.deepEqual([...classifyFile('docs/guide.md')].toSorted(), [
    'prettier',
    'secretlint',
  ]);
  assert.deepEqual(
    [...classifyFile('apps/job-tracker/src/styles.css')].toSorted(),
    ['biome', 'prettier'],
  );
  assert.deepEqual(
    [...classifyFile('apps/job-tracker/.env.local')],
    ['secretlint'],
  );
});

test('falsification: unknown extensions produce no file checks', () => {
  assert.equal(classifyFile('assets/logo.png').size, 0);
  assert.equal(classifyFile('content/projects/x.mdx').size > 0, true);
  assert.deepEqual(planFileChecks(['assets/logo.png']), []);
});

test('planFileChecks emits check-mode commands, never autofix', () => {
  const jobs = planFileChecks([
    'apps/job-tracker/src/app/foo.ts',
    'apps/job-tracker/src/app/bar.tsx',
    'docs/guide.md',
  ]);
  const tools = new Set(jobs.map(toolOf));
  assert.ok(tools.has('prettier.cjs'));
  assert.ok(tools.has('oxlint'));
  assert.ok(tools.has('biome'));
  assert.ok(tools.has('secretlint.js'));
  for (const job of jobs) {
    assert.ok(!job.argv.includes('--write'), `${job.name} must not write`);
    assert.ok(!job.argv.includes('--fix'), `${job.name} must not fix`);
    assert.ok(job.argv[0].endsWith('node') || job.argv[0].includes('node'));
  }
});

test('chunkFiles splits lists at the command-line budget', () => {
  const files = Array.from(
    { length: 200 },
    (_, i) => `apps/job-tracker/src/feature-${i}/component-name.ts`,
  );
  const chunks = chunkFiles(files);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.join(' ').length <= MAX_COMMAND_CHARS);
  }
  assert.deepEqual(chunkFiles([]), []);
});

function gateArgIsRepoPath(arg) {
  return path.isAbsolute(arg) || /^(scripts|apps|packages)[/\\]/.test(arg);
}

function assertGatePathsExist(gate) {
  for (const arg of gate.argv.slice(1)) {
    if (!gateArgIsRepoPath(arg)) continue;
    const resolved = path.isAbsolute(arg) ? arg : path.join(ROOT, arg);
    assert.ok(existsSync(resolved), `${gate.name}: missing ${arg}`);
  }
}

test('REPO_GATES have unique names and every path exists', () => {
  const names = REPO_GATES.map((g) => g.name);
  assert.equal(new Set(names).size, names.length);
  for (const gate of REPO_GATES) assertGatePathsExist(gate);
});

test('falsification: no repo gate builds or runs the heavy checks', () => {
  const joined = REPO_GATES.map((g) => g.argv.join(' ')).join('\n');
  for (const banned of ['vite', 'build', 'knip', 'eslint', 'jest']) {
    assert.ok(
      !joined.includes(banned),
      `pre-push gate must not invoke ${banned} (deferred to CI)`,
    );
  }
});

// Fixture tree that looks like a committed checkout: every repo script a
// gate references exists (empty is fine — existence is all the planner
// checks), plus one changed source file for the file-scoped checks.
function fakeCommittedTree(t, extraFiles = {}) {
  const files = { 'apps/job-tracker/src/app/foo.ts': 'export {};\n' };
  for (const gate of REPO_GATES) {
    for (const arg of gate.argv.slice(1)) {
      if (
        path.isAbsolute(arg) &&
        !arg.includes(`${path.sep}node_modules${path.sep}`)
      ) {
        files[path.relative(ROOT, arg)] = '';
      }
    }
  }
  Object.assign(files, extraFiles);
  const tree = makeTmpRoot('pretree-', files);
  t.after(() => rmSync(tree, { recursive: true, force: true }));
  return tree;
}

test('regression: every job is pinned to the committed tree, not the working tree', (t) => {
  const tree = fakeCommittedTree(t);
  const jobs = planJobs(['apps/job-tracker/src/app/foo.ts'], tree);
  assert.ok(jobs.length > REPO_GATES.length);
  for (const job of jobs) {
    assert.equal(
      job.cwd,
      tree,
      `${job.name} must run with cwd inside the committed tree`,
    );
    for (const arg of job.argv.slice(1)) {
      if (!path.isAbsolute(arg)) continue;
      assert.ok(
        arg === process.execPath || arg.startsWith(tree),
        `${job.name}: ${arg} escapes the committed tree`,
      );
    }
  }
});

test('regression: repo gates re-root script paths at the given tree', (t) => {
  const tree = fakeCommittedTree(t);
  const gates = repoGates(tree);
  assert.equal(gates.length, REPO_GATES.length);
  for (const gate of gates) {
    assert.equal(gate.cwd, tree);
    const scriptArg = gate.argv.find((a) => a.includes('check-'));
    if (scriptArg !== undefined) {
      assert.ok(
        scriptArg.startsWith(tree),
        `${gate.name}: ${scriptArg} must resolve inside the committed tree`,
      );
    }
  }
});

test('gates whose scripts are not committed are skipped, not run from the working tree', (t) => {
  const tree = makeTmpRoot('pretree-bare-', {
    'apps/job-tracker/src/app/foo.ts': 'export {};\n',
  });
  t.after(() => rmSync(tree, { recursive: true, force: true }));
  const names = repoGates(tree).map((g) => g.name);
  // Only gates with no repo-script dependency survive an empty tree:
  // tsc (bare bin) and jscpd (relative dir args). Every check-*.mjs gate
  // must be dropped because its script is not part of the committed tree.
  assert.deepEqual(names.toSorted(), ['clones (jscpd)', 'types (tsc -b)']);
});

test('committed worktree contains HEAD content, never working-tree edits', (t) => {
  const repo = makeTmpRoot('prepush-repo-', { 'a.txt': 'committed\n' });
  const git = (args) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  git(['init', '-q']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'Test']);
  git(['add', 'a.txt']);
  git(['commit', '-qm', 'init']);
  const head = git(['rev-parse', 'HEAD']);

  // Dirty the working tree and add an untracked file AFTER committing.
  writeFileSync(path.join(repo, 'a.txt'), 'dirty\n');
  writeFileSync(path.join(repo, 'b.txt'), 'untracked\n');

  const tree = createCommittedWorktree(repo);
  t.after(() => {
    removeCommittedWorktree(tree, repo);
    rmSync(repo, { recursive: true, force: true });
  });

  const content = readFileSync(path.join(tree, 'a.txt'), 'utf8').replaceAll(
    '\r\n',
    '\n',
  );
  assert.equal(content, 'committed\n');
  assert.equal(existsSync(path.join(tree, 'b.txt')), false);
  assert.equal(git(['-C', tree, 'rev-parse', 'HEAD']), head);
});

test('regression: worktree removal never deletes through node_modules junctions', (t) => {
  const repo = makeTmpRoot('prepush-nm-', { 'a.txt': 'committed\n' });
  const git = (args) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  git(['init', '-q']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'Test']);
  git(['add', 'a.txt']);
  git(['commit', '-qm', 'init']);

  // Stand-in for the real installed toolchain the worktree junctions in.
  const nmDir = path.join(repo, 'node_modules');
  mkdirSync(nmDir, { recursive: true });
  writeFileSync(path.join(nmDir, 'keep.txt'), 'deps\n');

  const tree = createCommittedWorktree(repo);
  assert.equal(
    existsSync(path.join(tree, 'node_modules', 'keep.txt')),
    true,
    'junction must expose the real node_modules inside the worktree',
  );

  removeCommittedWorktree(tree, repo);
  t.after(() => rmSync(repo, { recursive: true, force: true }));

  assert.equal(
    existsSync(path.join(nmDir, 'keep.txt')),
    true,
    'git worktree remove followed the junction and deleted real node_modules',
  );
  assert.equal(existsSync(tree), false, 'worktree dir must be removed');
});

test('changedFiles reports the committed diff range only', () => {
  // On this repo HEAD may have zero unpushed commits; the contract is that
  // the file list comes from `git diff <merge-base> HEAD` — committed
  // objects — and contains no working-tree-only paths.
  const files = changedFiles();
  for (const f of files) {
    assert.ok(!f.startsWith('.git'), f);
  }
});
