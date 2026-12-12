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
import ts from 'typescript';
import { gateConfig } from './gate-config.mjs';
import { createLogger } from './logger.mjs';
import {
  coreFileMatcher,
  resolveMutationWorkspace,
  shardFiles,
} from './mutation-targets.mjs';
import { resolveRootArg } from './repo-root.mjs';
import { runStryker } from './run-stryker.mjs';

const log = createLogger('check-mutation-diff');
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

// A file whose diff vs origin/main touches only comments/blank lines
// produces identical mutants and an identical score - running Stryker on
// it measures nothing and lets pre-existing weak coverage fail the floor
// for a JSDoc edit. A +/- line counts as code unless its trimmed content
// is empty or starts a comment (`//`, `/*`, `*`). Code lines inside block
// comments never start with `*` in this codebase's prettier style, and a
// real code line can never start with `//` or `/*`, so the filter only
// ever skips true comment-only diffs.
const COMMENT_LINE = /^\s*(?:\/\/|\/\*|\*)/;
const DIFF_CODE_LINE = /^[+-](?!\+\+|--)/;

function isCodeDiffLine(line) {
  if (!DIFF_CODE_LINE.test(line)) return false;
  const content = line.slice(1);
  return content.trim() !== '' && !COMMENT_LINE.test(content);
}

function hasCodeChange(file) {
  const diff = execFileSync(
    'git',
    ['diff', '--unified=0', '--diff-filter=ACMRT', 'origin/main', '--', file],
    { encoding: 'utf8' },
  );
  return diff.split(/\r?\n/).some(isCodeDiffLine);
}

// Type-only modules (export type/interface, import type) transpile to an
// empty `export {};` - Stryker instruments 0 mutants, finds no covering
// tests, and exits with "No tests were executed". They carry no runtime
// behavior to mutate, so they are never valid diff targets.
function emitsRuntimeCode(file) {
  const source = readFileSync(path.join(workspaceRoot, file), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  return outputText.replaceAll('export {};', '').trim() !== '';
}

const changedFiles = execFileSync(
  'git',
  ['diff', '--name-only', '--diff-filter=ACMRT', 'origin/main'],
  { encoding: 'utf8' },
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
  .filter(emitsRuntimeCode)
  .filter(hasCodeChange);

const targets = shard ? shardFiles(changedFiles, shard) : changedFiles;

if (targets.length === 0) {
  log.info(
    shard
      ? `Shard ${shard.index}/${shard.total} has no changed files to mutation-test (${workspaceDir}).`
      : `No changed TypeScript source files to mutation-test (${workspaceDir}).`,
  );
  process.exit(0);
}

if (dryRun) {
  log.info(
    `Mutation targets (${workspaceDir}${shard ? `, shard ${shard.index}/${shard.total}` : ''}): ${targets.join(',')}`,
  );
  process.exit(0);
}

runStryker(workspaceRoot, targets.join(','), {
  // Static mutants run the full suite per mutant and dominate wall-clock;
  // check-mutation-core already ignores them for the same reason.
  ignoreStatic: true,
  extraArgs,
});

// Stryker's aggregate threshold lets a weakly-tested file hide in a green
// run; the floor gate scores each diff target on its own. Only meaningful
// when Stryker itself passed - a failed run already reported its reason.
if (process.exitCode === 0) {
  const floor = gateConfig(resolveRootArg()).mutationFloor ?? {};
  const floorResult = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL('./check-mutation-floor.mjs', import.meta.url)),
      '--report',
      `${workspaceRoot}/reports/mutation/mutation.json`,
      '--targets',
      targets.join(','),
      '--min-score',
      String(floor.minScore ?? 80),
      '--min-mutants',
      String(floor.minMutants ?? 10),
    ],
    { stdio: 'inherit' },
  );
  process.exitCode = floorResult.status ?? 1;
}
