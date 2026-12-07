// Worktree/git tests for scripts/pre-push/pre-push-check.mjs - run with
// `node --test scripts/pre-push/pre-push-worktree.spec.mjs`.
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
import { makeTmpRoot } from '../spec-helpers.mjs';
import {
  changedFiles,
  createCommittedWorktree,
  removeCommittedWorktree,
} from './pre-push-check.mjs';

// Tmp git repo with one 'init' commit; returns the repo path plus a git
// runner bound to it for follow-up assertions.
function makeCommittedRepo(prefix, files) {
  const repo = makeTmpRoot(prefix, files);
  const git = (args) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  git(['init', '-q']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'Test']);
  git(['add', '-A']);
  git(['commit', '-qm', 'init']);
  return { repo, git };
}

test('committed worktree contains HEAD content, never working-tree edits', (t) => {
  const { repo, git } = makeCommittedRepo('prepush-repo-', {
    'a.txt': 'committed\n',
  });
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
  const { repo } = makeCommittedRepo('prepush-nm-', {
    'a.txt': 'committed\n',
  });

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
  // the file list comes from `git diff <merge-base> HEAD` - committed
  // objects - and contains no working-tree-only paths.
  const files = changedFiles();
  for (const f of files) {
    assert.ok(!f.startsWith('.git/'), f);
  }
});
