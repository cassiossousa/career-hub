#!/usr/bin/env node
// Pre-push hook orchestrator - must finish in <10s on Windows.
//
// Checks run against a temporary `git worktree` of HEAD, never the working
// tree: uncommitted edits, staged-but-uncommitted files, and untracked files
// cannot influence the result (same contract as `git checkout-index` /
// SonarQube-style pre-push scanners - only what the push transfers is
// verified).
//
// Three tiers, all deterministic (filesystem/git inputs only):
//  1. File-scoped checks on files changed vs the upstream merge-base -
//     check-mode only (no --fix/--write; lint-staged already autofixed
//     them at commit time).
//  2. Repo-wide invariant gates spawned in parallel, bypassing `npm run`
//     startup overhead. Everything expensive (typed ESLint, knip,
//     depcruise arch, Jest, builds, npm audit, full-repo prettier/oxlint)
//     stays in `verify:all`/CI, which is authoritative on every push.
//
// All tool bins are Node-launchable JS entries, so we spawn
// `node <bin>` directly - no .cmd/shell quoting issues on Windows.

import { execFileSync, spawn } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  rmdirSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { planFileChecks } from './prepushFileChecks.mjs';
import { repoGates } from './prepushGates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// node_modules dirs that must exist inside the committed worktree for the
// gates to resolve their toolchain. Junctioned/symlinked to the real ones -
// dependencies are never committed, so the worktree borrows them.
const NM_DIRS = [
  'node_modules',
  'apps/professional-portfolio/node_modules',
  'apps/job-tracker/node_modules',
  'apps/almost-apply/node_modules',
  'packages/ui/node_modules',
  'packages/i18n/node_modules',
];

export const REPO_GATES = repoGates(ROOT);

export function planJobs(files, root = ROOT) {
  const existing = files.filter((f) => existsSync(path.join(root, f)));
  return [...repoGates(root), ...planFileChecks(existing, root)];
}

export { classifyFile, planFileChecks } from './prepushFileChecks.mjs';
export { repoGates } from './prepushGates.mjs';

function git(args, cwd = ROOT) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

export function changedFiles(repoRoot = ROOT) {
  let base;
  try {
    const upstream = git(
      ['rev-parse', '--abbrev-ref', '@{upstream}'],
      repoRoot,
    );
    base = git(['merge-base', 'HEAD', upstream], repoRoot);
  } catch {
    try {
      base = git(['merge-base', 'HEAD', 'origin/main'], repoRoot);
    } catch {
      return [];
    }
  }
  if (!base) return [];
  const out = git(['diff', '--name-only', base, 'HEAD'], repoRoot);
  return out
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean);
}

// Materialize HEAD as a standalone worktree so every gate reads committed
// content only. node_modules is gitignored, so each workspace's deps dir is
// linked in - the worktree sees the same installed toolchain.
export function createCommittedWorktree(repoRoot = ROOT) {
  const dir = path.join(
    tmpdir(),
    `career-hub-prepush-${process.pid}-${Date.now()}`,
  );
  git(['worktree', 'add', '--detach', dir, 'HEAD'], repoRoot);
  for (const rel of NM_DIRS) {
    const src = path.join(repoRoot, rel);
    if (!existsSync(src)) continue;
    const dest = path.join(dir, rel);
    mkdirSync(path.dirname(dest), { recursive: true });
    symlinkSync(src, dest, process.platform === 'win32' ? 'junction' : 'dir');
  }
  return dir;
}

function unlinkNodeModulesLinks(dir) {
  // Junctions must go before `git worktree remove`: on Windows git's
  // recursive delete follows them and would wipe the REAL node_modules
  // they point at. rmdir on a junction removes the link itself.
  for (const rel of NM_DIRS) {
    const link = path.join(dir, rel);
    try {
      if (lstatSync(link).isSymbolicLink()) rmdirSync(link);
    } catch {
      // absent or not a link - nothing to unlink
    }
  }
}

function removeWorktreeEntry(dir, repoRoot) {
  try {
    git(['worktree', 'remove', '--force', dir], repoRoot);
  } catch {
    try {
      git(['worktree', 'prune'], repoRoot);
    } catch {
      // best-effort cleanup; a stale admin entry is pruned next run
    }
  }
}

export function removeCommittedWorktree(dir, repoRoot = ROOT) {
  unlinkNodeModulesLinks(dir);
  removeWorktreeEntry(dir, repoRoot);
}

const JOB_TIMEOUT_MS = 120_000;

function runJob(job) {
  return new Promise((resolve) => {
    const start = performance.now();
    // Announce before spawn so parallel jobs are all visible up front; the
    // elapsed ms lands in the sorted report when each one exits.
    console.log(`> ${job.name}`);
    const child = spawn(job.argv[0], job.argv.slice(1), {
      cwd: job.cwd,
      windowsHide: true,
    });
    let out = '';
    child.stdout.on('data', (d) => {
      out += d;
    });
    child.stderr.on('data', (d) => {
      out += d;
    });
    const timer = setTimeout(() => child.kill(), JOB_TIMEOUT_MS);
    const done = (code) => {
      clearTimeout(timer);
      resolve({
        job,
        code,
        ms: Math.round(performance.now() - start),
        out: out.slice(-4000),
      });
    };
    child.on('error', () => done(1));
    child.on('close', (code) => done(code ?? 1));
  });
}

// Prints one job result; returns true when the job failed.
function reportJobResult(r) {
  if (r.code === 0) {
    console.log(`ok    ${r.job.name} (${r.ms}ms)`);
    return false;
  }
  console.log(`FAIL  ${r.job.name} (${r.ms}ms)`);
  const tail = r.out.trim().split('\n').slice(-15).join('\n');
  if (tail) console.log(tail);
  return true;
}

async function main() {
  const files = changedFiles();
  const tree = createCommittedWorktree();
  try {
    const jobs = planJobs(files, tree);
    console.log(
      `pre-push: ${files.length} changed file(s), ${jobs.length} check(s) ` +
        `against committed tree ${tree} ` +
        `(heavy gates deferred to CI verify:all)`,
    );
    const results = await Promise.all(jobs.map(runJob));
    results.sort((a, b) => a.job.name.localeCompare(b.job.name));
    const failed = results.filter(reportJobResult).length;
    if (failed > 0) {
      console.log(`${failed} check(s) failed - fix before pushing`);
      process.exitCode = 1;
    } else {
      console.log('all pre-push checks passed');
    }
  } finally {
    removeCommittedWorktree(tree);
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  await main();
}
