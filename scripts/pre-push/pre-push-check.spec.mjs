// Tests for scripts/pre-push/pre-push-check.mjs - run with
// `node --test scripts/pre-push-check.spec.mjs`.
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { chunkFiles, MAX_COMMAND_CHARS } from '../chunk-files.mjs';
import { makeTmpRoot } from '../spec-helpers.mjs';
import {
  API_REPO_ROOT,
  classifyFile,
  planFileChecks,
  planJobs,
  REPO_GATES,
  repoGates,
} from './pre-push-check.mjs';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const FOO_TS = 'apps/job-tracker/src/app/foo.ts';
const toolOf = (job) => path.basename(job.argv[1]);

test('classifyFile routes each file kind to the right tools', () => {
  assert.deepEqual([...classifyFile(FOO_TS)].toSorted(), [
    'biome',
    'eslint',
    'oxlint',
    'prettier',
    'secretlint',
  ]);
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
    FOO_TS,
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
  for (const [index, arg] of gate.argv.slice(1).entries()) {
    if (gate.argv[index] === '--api-repo') {
      assert.equal(arg, API_REPO_ROOT);
      continue;
    }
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
// gate references exists (empty is fine - existence is all the planner
// checks), plus one changed source file for the file-scoped checks.
function fakeCommittedTree(t, extraFiles = {}) {
  const files = {
    [FOO_TS]: 'export {};\n',
    ...committedGateFiles(),
    ...extraFiles,
  };
  const tree = makeTmpRoot('pretree-', files);
  t.after(() => rmSync(tree, { recursive: true, force: true }));
  return tree;
}

function committedGateFiles() {
  return Object.fromEntries(
    REPO_GATES.flatMap((gate) =>
      gate.argv.slice(1).flatMap((arg, index) => {
        const isApiRepoPath = gate.argv[index] === '--api-repo';
        const isExternalDependency = arg.includes(
          `${path.sep}node_modules${path.sep}`,
        );
        if (isApiRepoPath || !path.isAbsolute(arg) || isExternalDependency) {
          return [];
        }
        return [[path.relative(ROOT, arg), '']];
      }),
    ),
  );
}

function isWithinTree(tree, candidate) {
  const relative = path.relative(tree, candidate);
  return (
    relative === '' ||
    (!path.isAbsolute(relative) &&
      relative !== '..' &&
      !relative.startsWith(`..${path.sep}`))
  );
}

test('regression: every job is pinned to the committed tree, not the working tree', (t) => {
  const tree = fakeCommittedTree(t);
  const jobs = planJobs([FOO_TS], tree);
  assert.ok(jobs.length > REPO_GATES.length);
  assert.ok(jobs.some((job) => job.cwd === tree));
  assert.ok(jobs.some((job) => job.scope === 'apps/job-tracker'));
  const outsideTree = path.join(
    path.dirname(tree),
    `${path.basename(tree)}-outside`,
  );
  assert.equal(isWithinTree(tree, outsideTree), false);
  for (const job of jobs) assertJobPathsStayInTree(job, tree);
});

function assertJobPathsStayInTree(job, tree) {
  assert.ok(
    isWithinTree(tree, job.cwd),
    `${job.name} must run with cwd inside the committed tree`,
  );
  for (const arg of job.argv.slice(1).filter(path.isAbsolute)) {
    if (arg === API_REPO_ROOT) continue;
    assert.ok(
      arg === process.execPath || isWithinTree(tree, arg),
      `${job.name}: ${arg} escapes the committed tree`,
    );
  }
}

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
    [FOO_TS]: 'export {};\n',
  });
  t.after(() => rmSync(tree, { recursive: true, force: true }));
  const names = repoGates(tree).map((g) => g.name);
  // Only gates with no repo-script dependency survive an empty tree:
  // tsc (bare bin), jscpd (relative dir args), and git-detect-case-change
  // (node_modules-resident). Every check-*.mjs gate must be dropped because
  // its script is not part of the committed tree.
  assert.deepEqual(names.toSorted(), [
    'case-sensitivity',
    'clones (jscpd)',
    'types (tsc -b)',
  ]);
});
