#!/usr/bin/env node
/**
 * Emits the CI mutation matrix as a JSON array on stdout - one entry per
 * (workspace, shard) leg:
 *
 *   [{ "workspace": "job-tracker", "dir": "apps/job-tracker",
 *      "shard": "3/20", "report": "job-tracker-3" }, ...]
 *
 * Shard counts come from SHARD_COUNTS below (one integer per workspace -
 * the only tuning knob); the partition itself is computed from live source
 * + committed weights/ranges via coreShardPlan, the same LPT bin-packing
 * check-mutation-core --shard i/n resolves at run time, so the matrix can
 * never drift from what the gates actually execute. Hand-maintained i/n
 * lists went stale every time a file grew - this script is the fix.
 *
 * Diagnostics go to stderr: stdout must stay pure JSON for
 * `fromJSON(needs.plan.outputs.matrix)` in ci.yml.
 *
 *   node scripts/mutation-plan.mjs            # matrix JSON on stdout, shard table on stderr
 *   node scripts/mutation-plan.mjs --summary  # also list every matrix leg on stderr
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  coreMutationUnits,
  coreShardPlan,
  expandCoreFiles,
  MUTATION_WORKSPACES,
} from './mutation-targets.mjs';
import { invokedAsScript } from './script-cli.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Shards per workspace dir. Raise a count when the summary table shows a
// heavy tail; the partition rebalance is automatic. Counts above the unit
// count are clamped so no runner is spent on an empty shard. Exported for
// the spec - it is the only tuning knob in the planner.
export const SHARD_COUNTS = {
  'apps/job-tracker': 14,
  'apps/professional-portfolio': 1,
  'apps/almost-apply': 5,
  'apps/apply-agent': 1,
  'packages/ui': 7,
};

const pkgNameCache = new Map();

/** npm workspace name from the dir's package.json (`job-tracker`, `@career-hub/ui`). */
function workspaceName(workspaceDir) {
  if (!pkgNameCache.has(workspaceDir)) {
    const pkg = JSON.parse(
      readFileSync(path.join(ROOT, workspaceDir, 'package.json'), 'utf8'),
    );
    if (typeof pkg.name !== 'string' || pkg.name === '') {
      throw new Error(`${workspaceDir}/package.json has no name`);
    }
    pkgNameCache.set(workspaceDir, pkg.name);
  }
  return pkgNameCache.get(workspaceDir);
}

/** Artifact/report slug: `@career-hub/ui` -> `career-hub-ui`, others unchanged. */
function reportSlug(name) {
  return name.replace(/^@/, '').replaceAll('/', '-');
}

function shardCount(workspaceDir, unitCount) {
  const requested = SHARD_COUNTS[workspaceDir] ?? 1;
  return Math.max(1, Math.min(requested, Math.max(1, unitCount)));
}

/**
 * One matrix entry per (workspace, shard). `shard` is always `i/n` - the
 * gates parse 1/1 as "unsharded" themselves, so single-shard workspaces
 * need no special-casing here. Workspaces are emitted in sorted dir order
 * for a deterministic matrix.
 */
export function buildMatrix() {
  const include = [];
  const summary = [];
  for (const workspaceDir of Object.keys(MUTATION_WORKSPACES).toSorted()) {
    const workspace = MUTATION_WORKSPACES[workspaceDir];
    const files = expandCoreFiles(workspaceDir, workspace);
    const unitCount = coreMutationUnits(files, workspaceDir).length;
    const total = shardCount(workspaceDir, unitCount);
    const bins = coreShardPlan(files, total, workspaceDir);
    const name = workspaceName(workspaceDir);
    const slug = reportSlug(name);
    bins.forEach((bin, i) => {
      include.push({
        workspace: name,
        dir: workspaceDir,
        shard: `${i + 1}/${total}`,
        report: total > 1 ? `${slug}-${i + 1}` : slug,
      });
    });
    summary.push(
      `${workspaceDir}: ${files.length} files / ${unitCount} units -> ` +
        `${total} shards (loads: ${bins.map((b) => b.load).join(', ')})`,
    );
  }
  return { include, summary };
}

export function run(argv = process.argv) {
  const { include, summary } = buildMatrix();
  // Diagnostics stay on stderr - stdout must remain pure JSON for
  // `fromJSON(needs.mutation-plan.outputs.matrix)` in ci.yml.
  for (const line of summary) console.error(`[mutation-plan] ${line}`);
  if (argv.includes('--summary')) {
    for (const entry of include) {
      console.error(
        `[mutation-plan]   ${entry.workspace} ${entry.shard} -> ${entry.report}`,
      );
    }
  }
  process.stdout.write(`${JSON.stringify(include)}\n`);
  return 0;
}

if (invokedAsScript(import.meta.url)) {
  process.exitCode = run();
}
