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
//     startup overhead. File-scoped checks include typed ESLint on changed
//     code files so eslint-only rules fail here, not first in CI. The
//     whole-repo sweeps (knip, full depcruise, Jest, builds, npm audit,
//     full-repo prettier/oxlint) stay in `verify-all`/CI, which is
//     authoritative on every push.
//
// All tool bins are Node-launchable JS entries, so we spawn
// `node <bin>` directly - no .cmd/shell quoting issues on Windows.

import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  getAutoPrioritizedJobs,
  saveFailedJobs,
} from '../../orchestrators/auto-prioritize.mjs';
import { runParallel } from '../../orchestrators/script-orchestrator.mjs';
import { prioritizeJobs } from '../../orchestrators/script-plan-scheduler.mjs';
import { createLogger } from '../logger.mjs';
import { formatJobLabel, formatJobResult, runJob } from '../script-runner.mjs';
import { planFileChecks } from './pre-push-file-checks.mjs';
import { repoGates } from './pre-push-gates.mjs';

const log = createLogger('pre-push-check');
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
export const API_REPO_ROOT = path.resolve(ROOT, '..', 'career-hub-api');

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

export const REPO_GATES = repoGates(ROOT, API_REPO_ROOT);

export function planJobs(files, root = ROOT) {
  const existing = files.filter((f) => existsSync(path.join(root, f)));
  return [...repoGates(root, API_REPO_ROOT), ...planFileChecks(existing, root)];
}

export { classifyFile, planFileChecks } from './pre-push-file-checks.mjs';
export { repoGates } from './pre-push-gates.mjs';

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

function unlinkLink(link) {
  const st = lstatSync(link);
  if (!st.isSymbolicLink()) return;
  // Junctions report isDirectory() and need rmdir; POSIX dir
  // symlinks need unlink - rmdir throws ENOTDIR on them.
  if (st.isDirectory()) rmdirSync(link);
  else unlinkSync(link);
}

function unlinkNodeModulesLinks(dir) {
  // Junctions must go before `git worktree remove`: on Windows git's
  // recursive delete follows them and would wipe the REAL node_modules
  // they point at. rmdir on a junction removes the link itself.
  for (const rel of NM_DIRS) {
    try {
      unlinkLink(path.join(dir, rel));
    } catch (error) {
      // Absent link is fine; anything else (permissions, races) surfaces.
      if (error?.code !== 'ENOENT') throw error;
    }
  }
}

function removeWorktreeEntry(dir, repoRoot) {
  try {
    git(['worktree', 'remove', '--force', dir], repoRoot);
  } catch {
    try {
      git(['worktree', 'prune'], repoRoot);
    } catch (error) {
      // best-effort cleanup; a stale admin entry is pruned next run
      log.warn('worktree prune failed; stale admin entry pruned next run', {
        dir,
        error: String(error),
      });
    }
  }
}

export function removeCommittedWorktree(dir, repoRoot = ROOT) {
  unlinkNodeModulesLinks(dir);
  removeWorktreeEntry(dir, repoRoot);
}

// Prints one job result; returns true when the job failed.
function reportJobResult(r) {
  log.info(formatJobResult(r));
  if (r.code !== 0) {
    const tail = r.tail.trim().split('\n').slice(-15).join('\n');
    if (tail) log.error(tail);
    return true;
  }
  return false;
}

function warnIfOversized(files) {
  if (files.length <= 40) return;
  log.warn(
    `${files.length} changed file(s) is above the 40-file advisory ` +
      'budget - consider epic-chunk decomposition; verify-all ' +
      'check-diff-size fails above 120.',
  );
}

async function runGateJobs(jobs, failedLogPath) {
  // Auto-prioritize previously failed jobs
  const autoPrioritized = getAutoPrioritizedJobs(jobs, failedLogPath);
  const prioritizedJobs =
    autoPrioritized.length > 0 ? prioritizeJobs(jobs, autoPrioritized) : jobs;

  if (autoPrioritized.length > 0) {
    log.info(`Auto-prioritized jobs: ${autoPrioritized.join(', ')}`);
  }

  const { results, failed, failedJobs } = await runParallel(prioritizedJobs, {
    keepGoing: true,
    run: runJob,
    onStart: (job) => log.info(`> ${formatJobLabel(job)}`),
  });

  // Save failed jobs for auto-prioritization
  saveFailedJobs(failedLogPath, failedJobs);

  results.sort((a, b) =>
    formatJobLabel(a.job).localeCompare(formatJobLabel(b.job)),
  );
  const failedReported = results.filter(reportJobResult).length;
  const failureCount = failedReported > 0 ? failedReported : failed;
  if (failureCount > 0) {
    log.error(`${failureCount} check(s) failed - fix before pushing`);
    process.exitCode = 1;
  } else {
    log.info('all pre-push checks passed');
  }
}

async function main() {
  const files = changedFiles();
  const tree = createCommittedWorktree();
  const failedLogPath = path.join(ROOT, '.pre-push-failed.log');
  try {
    const jobs = planJobs(files, tree);
    log.info(
      `${files.length} changed file(s), ${jobs.length} check(s) ` +
        `against committed tree ${tree} ` +
        `(heavy gates deferred to CI verify-all)`,
    );
    warnIfOversized(files);
    await runGateJobs(jobs, failedLogPath);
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
