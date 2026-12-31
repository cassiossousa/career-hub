#!/usr/bin/env node
/**
 * Mutation-tests the sources a workspace changed vs origin/main. The diff
 * gate only covers changed files - run via `check-mutation-diff`.
 *
 * `git diff` runs in the current working directory, so invoke from inside
 * the repo (or a fixture repo, for tests). `--dry-run` prints the resolved
 * mutate targets and exits without spawning Stryker.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gateConfig } from './gate-config.mjs';
import { createLogger } from './logger.mjs';
import {
  changedLineRanges,
  isCodeDiffLine,
  mergeLineRanges,
  rangeTarget,
  splitRangeTarget,
} from './mutation-diff-lines.mjs';
import { fileWeightResolver, partitionUnits } from './mutation-shards.mjs';
import { emitsMutableCode } from './mutation-surface.mjs';
import {
  coreFileMatcher,
  emitsRuntimeCode,
  resolveMutationWorkspace,
} from './mutation-targets.mjs';
import { resolveRootArg } from './repo-root.mjs';
import { runStryker } from './run-stryker.mjs';

const log = createLogger('check-mutation-diff');
// Git runs pinned to the repo root: the script is invoked both from the
// repo root (specs, plan runners) and from the workspace dir
// (`npm run --workspace`), and pathspecs are cwd-relative.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { workspaceDir, workspace, workspaceRoot, dryRun, extraArgs, shard } =
  resolveMutationWorkspace('check-mutation-diff.mjs');

// The diff gate covers changed files inside the workspace's declared
// mutation surface (coreGlobs) - the same scope check-mutation-core uses.
// UI components, mocks, locale data, and spec fixtures produce unkillable
// mutants by design, so they are out of scope here too.
function isTestHarnessPath(file) {
  return /\/src\/(test|testkit)\//.test(file);
}

function isMutatableSource(file) {
  return (
    /\.(ts|tsx)$/.test(file) &&
    !file.endsWith('.d.ts') &&
    !/\.(test|spec)\.(ts|tsx)$/.test(file) &&
    !isTestHarnessPath(file)
  );
}

const inCoreScope = coreFileMatcher(workspace);

// One `git diff -U0` per changed file, cached: hasCodeChange needs the
// whole diff, changedLineRanges needs the same hunks. Diffing vs
// origin/main matches what CI checks out for PR runs.
const diffCache = new Map();
function diffTextFor(file) {
  if (!diffCache.has(file)) {
    diffCache.set(
      file,
      execFileSync(
        'git',
        [
          'diff',
          '--unified=0',
          '--diff-filter=ACMRT',
          'origin/main',
          '--',
          file,
        ],
        { encoding: 'utf8', cwd: ROOT },
      ),
    );
  }
  return diffCache.get(file);
}

// A file whose diff touches only comments/blank lines produces identical
// mutants and an identical score - running Stryker on it measures nothing
// and lets pre-existing weak coverage fail the floor for a JSDoc edit.
function hasCodeChange(file) {
  return diffTextFor(file).split(/\r?\n/).some(isCodeDiffLine);
}

const changedFiles = execFileSync(
  'git',
  ['diff', '--name-only', '--diff-filter=ACMRT', 'origin/main'],
  { encoding: 'utf8', cwd: ROOT },
)
  .split(/\r?\n/)
  .filter(
    (file) =>
      workspace.srcPrefixes.some((prefix) => file.startsWith(prefix)) &&
      isMutatableSource(file),
  )
  // Stryker runs with the workspace dir as its working directory - strip
  // the repo-root-relative prefix git reports down to that dir, then keep
  // only files inside the workspace's mutation surface.
  .map((file) => file.slice(`${workspaceDir}/`.length))
  .filter(inCoreScope)
  .filter((file) => emitsRuntimeCode(workspaceRoot, file))
  // Re-export barrels emit runtime code but instrument 0 mutants - Stryker
  // then fails its dry run with "No tests were executed".
  .filter((file) => emitsMutableCode(workspaceRoot, file))
  // git pathspecs resolve against the repo root, so diff lookups need the
  // unstripped `workspaceDir/rel` form - the stripped rel matches nothing.
  .filter((file) => hasCodeChange(`${workspaceDir}/${file}`));

// Changed-line units: each merged hunk range becomes one mutate target
// weighted by its share of the file's estimated cost, so LPT packs diff
// work at sub-file granularity (a one-line fix in a 9M ms file no longer
// pins a whole shard to the file's full mutant set).
const weightOfFile = fileWeightResolver(workspaceDir);
const locCache = new Map();
function fileLoc(rel) {
  if (!locCache.has(rel)) {
    try {
      locCache.set(
        rel,
        readFileSync(`${workspaceRoot}/${rel}`, 'utf8').split(/\r?\n/).length,
      );
    } catch {
      locCache.set(rel, 0);
    }
  }
  return locCache.get(rel);
}

const units = changedFiles.flatMap((rel) => {
  const fileWeight = weightOfFile(rel);
  const loc = fileLoc(rel);
  return mergeLineRanges(
    changedLineRanges(diffTextFor(`${workspaceDir}/${rel}`)),
  ).map((range) => ({
    target: rangeTarget(rel, range),
    weight: Math.max(
      1,
      Math.round(
        (fileWeight * (range.end - range.start + 1)) / Math.max(1, loc),
      ),
    ),
  }));
});

const targets = shard
  ? partitionUnits(units, shard.total)[shard.index - 1].files
  : units.map((unit) => unit.target);

if (targets.length === 0) {
  log.info(
    shard
      ? `Shard ${shard.index}/${shard.total} has no changed lines to mutation-test (${workspaceDir}).`
      : `No changed TypeScript source lines to mutation-test (${workspaceDir}).`,
  );
  process.exit(0);
}

if (dryRun) {
  log.info(
    `Mutation targets (${workspaceDir}${shard ? `, shard ${shard.index}/${shard.total}` : ''}): ${targets.join(',')}`,
  );
  if (shard) {
    for (const [i, bin] of partitionUnits(units, shard.total).entries()) {
      log.info(
        `  shard ${i + 1}/${shard.total}: ${bin.files.length} targets, est. weight ${bin.load}`,
      );
    }
  }
  process.exit(0);
}

runStryker(workspaceRoot, targets.join(','), {
  // Static mutants run the full suite per mutant and dominate wall-clock;
  // check-mutation-core already ignores them for the same reason.
  ignoreStatic: true,
  extraArgs,
});

// Stryker's aggregate threshold lets a weakly-tested file hide in a green
// run; the floor gate scores each changed file on its own. The report
// only contains mutants Stryker generated inside this shard's ranges, so
// file-level targets score exactly the diff mutants. Only meaningful when
// Stryker itself passed - a failed run already reported its reason.
if (process.exitCode === 0) {
  const floor = gateConfig(resolveRootArg()).mutationFloor ?? {};
  const floorTargets = [
    ...new Set(targets.map((t) => splitRangeTarget(t)?.path ?? t)),
  ];
  const floorResult = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('./check-mutation-floor.mjs', import.meta.url)),
      '--report',
      `${workspaceRoot}/reports/mutation/mutation.json`,
      '--targets',
      floorTargets.join(','),
      '--min-score',
      String(floor.minScore ?? 80),
      '--min-mutants',
      String(floor.minMutants ?? 10),
    ],
    { stdio: 'inherit' },
  );
  process.exitCode = floorResult.status ?? 1;
}
