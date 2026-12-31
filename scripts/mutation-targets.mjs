/**
 * Single registry of mutation-gated workspaces: which source prefix the
 * diff gate watches and which globs the core gate mutates. A workspace only
 * belongs here once it has a stryker.config.mjs and Jest specs covering the
 * scoped surface - mutating untested code produces a permanently red gate.
 *
 * Cost weighting and sub-file range expansion live in mutation-shards.mjs;
 * the range-cutting algorithm lives in mutation-ranges.mjs. Both are
 * re-exported here so existing gate/spec imports keep working.
 */
import { existsSync, globSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from './logger.mjs';
import {
  fileWeightResolver,
  partitionFiles,
  partitionUnits,
  unitsFor,
} from './mutation-shards.mjs';

export {
  coreUnits,
  emitsRuntimeCode,
  estimateFileWeight,
  logCoreShardSummary,
  partitionFiles,
  shardCoreTargets,
} from './mutation-shards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = createLogger('mutation-targets');

const SRC_SPEC_EXCLUDES = [
  '!src/**/*.spec.ts',
  '!src/**/*.spec.tsx',
  '!src/**/*.test.ts',
  '!src/**/*.test.tsx',
];

// sonarjs/no-duplicate-string: shared by every coreGlobs that spans src/.
const DTS_EXCLUDE = '!**/*.d.ts';

export const MUTATION_WORKSPACES = {
  'apps/job-tracker': {
    // Repo-root-relative prefixes `git diff --name-only` must match.
    srcPrefixes: ['apps/job-tracker/src/'],
    coreGlobs: [
      'src/services/**',
      'src/types/**',
      'src/store/**',
      'src/i18n/dictionaries.ts',
      'src/i18n/interpolate.ts',
      'src/app/storage.ts',
      'src/app/routePaths.ts',
      ...SRC_SPEC_EXCLUDES,
    ].join(','),
  },
  'apps/professional-portfolio': {
    srcPrefixes: ['apps/professional-portfolio/src/'],
    coreGlobs: [
      'src/services/**',
      'src/types/**',
      'src/i18n/dictionaries.ts',
      'src/app/storage.ts',
      'src/app/routePaths.ts',
      ...SRC_SPEC_EXCLUDES,
    ].join(','),
  },
  'apps/almost-apply': {
    srcPrefixes: ['apps/almost-apply/src/'],
    // Pure-logic core: api client/settings, board boundary + drivers, fill
    // primitives, messaging. src/ui is component surface (same exclusion as
    // the apps' features/), src/testkit is spec fixtures.
    // No {ts,tsx} brace globs: --mutate is comma-separated, so a brace
    // comma splits the pattern in two (and bare ** would hit rules.json,
    // which has no Stryker parser).
    coreGlobs: [
      'src/api/**/*.ts',
      'src/api/**/*.tsx',
      'src/boards/**/*.ts',
      'src/boards/**/*.tsx',
      'src/fill/**/*.ts',
      'src/fill/**/*.tsx',
      'src/messaging/**/*.ts',
      'src/messaging/**/*.tsx',
      ...SRC_SPEC_EXCLUDES,
      DTS_EXCLUDE,
    ].join(','),
  },
  'apps/apply-agent': {
    srcPrefixes: ['apps/apply-agent/src/'],
    // Pure-logic core: env config, api wrapper, fill runner, control server.
    // src/main.ts is the entrypoint (env -> wiring -> listen) with no spec -
    // mutating it can only produce NoCoverage survivors.
    coreGlobs: [
      'src/**/*.ts',
      ...SRC_SPEC_EXCLUDES,
      '!src/main.ts',
      DTS_EXCLUDE,
    ].join(','),
  },
  'packages/ui': {
    // packages/ui has no src/ dir - its mutation surface is components/ and
    // pdf/, the directories with Jest specs. theme/, i18n/, testkit/
    // are untested and stay out until specs exist.
    srcPrefixes: ['packages/ui/components/', 'packages/ui/pdf/'],
    coreGlobs: [
      'components/**',
      'pdf/**',
      '!components/**/*.spec.ts',
      '!components/**/*.spec.tsx',
      '!components/**/*.test.ts',
      '!components/**/*.test.tsx',
      '!pdf/**/*.spec.ts',
      '!pdf/**/*.spec.tsx',
      '!pdf/**/*.test.ts',
      '!pdf/**/*.test.tsx',
      DTS_EXCLUDE,
    ].join(','),
  },
};

/**
 * Parses `i/n` shard syntax (`--shard=2/4` or `--shard 2/4`). Returns null
 * for `1/1` so single-shard runs keep the legacy glob-string path. Exits 1
 * on malformed input - a typo'd shard must fail loudly, not silently run
 * the full suite.
 */
function invalidShard(value) {
  log.error(`Invalid --shard value "${value ?? ''}" - expected i/n, 1<=i<=n`);
  process.exit(1);
}

export function parseShard(value) {
  const match = /^(\d+)\/(\d+)$/.exec(String(value ?? ''));
  if (match === null) invalidShard(value);
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (index < 1 || index > total) invalidShard(value);
  return total === 1 ? null : { index, total };
}

/** Time-balanced shard split - replaces count round-robin. */
export function shardFiles(files, shard, workspaceDir) {
  return partitionFiles(files, shard.total, fileWeightResolver(workspaceDir))[
    shard.index - 1
  ].files;
}

/** Prints the per-shard estimate table both mutation gates show on --dry-run. */
export function logShardSummary(logger, files, total, workspaceDir) {
  for (const [i, bin] of partitionFiles(
    files,
    total,
    fileWeightResolver(workspaceDir),
  ).entries()) {
    logger.info(
      `  shard ${i + 1}/${total}: ${bin.files.length} files, est. weight ${bin.load}`,
    );
  }
}

/** Minimal glob -> RegExp for the negated coreGlobs entries. */
function globToRegExp(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const pattern = escaped
    .replace(/\*\*\//g, '@@DS@@')
    .replace(/\*\*/g, '@@D@@')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/@@DS@@/g, '(?:.*/)?')
    .replace(/@@D@@/g, '.*');
  return new RegExp(`^${pattern}$`);
}

function globFiles(workspaceRoot, pattern) {
  return globSync(pattern, { cwd: workspaceRoot, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(workspaceRoot, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join('/'),
    );
}

function isCoreFile(rel, negatives) {
  return (
    /\.(ts|tsx)$/.test(rel) &&
    !rel.endsWith('.d.ts') &&
    !negatives.some((re) => re.test(rel))
  );
}

/**
 * Predicate over workspace-relative paths: true when the file sits inside
 * the workspace's declared mutation surface (coreGlobs positives, minus
 * negations). The diff gate intersects changed files with this so UI,
 * mocks, and locale data - excluded from core mutation by design - are not
 * diff-mutated either.
 */
export function coreFileMatcher(workspace) {
  const patterns = workspace.coreGlobs.split(',');
  const positives = patterns
    .filter((p) => !p.startsWith('!'))
    .map(globToRegExp);
  const negatives = patterns
    .filter((p) => p.startsWith('!'))
    .map((p) => globToRegExp(p.slice(1)));
  return (rel) =>
    positives.some((re) => re.test(rel)) &&
    !negatives.some((re) => re.test(rel));
}

/**
 * Expands a workspace's coreGlobs into a sorted workspace-relative file
 * list, honoring the `!` negations. Only used for sharded runs - Stryker's
 * --mutate takes comma-separated entries, so a shard is expressed as an
 * explicit file subset.
 */
export function expandCoreFiles(workspaceDir, workspace) {
  const workspaceRoot = path.join(ROOT, workspaceDir);
  const patterns = workspace.coreGlobs.split(',');
  const positives = patterns.filter((p) => !p.startsWith('!'));
  const negatives = patterns
    .filter((p) => p.startsWith('!'))
    .map((p) => globToRegExp(p.slice(1)));

  const files = new Set();
  for (const pattern of positives) {
    for (const rel of globFiles(workspaceRoot, pattern)) {
      if (isCoreFile(rel, negatives)) files.add(rel);
    }
  }
  return [...files].toSorted();
}

/**
 * A workspace's mutation units (whole files plus committed sub-file
 * ranges) before partitioning - the shard planner needs the count for
 * clamping and the gates need the bins.
 */
export function coreMutationUnits(files, workspaceDir) {
  return unitsFor(workspaceDir, files);
}

/**
 * LPT bins over those units; bin i is exactly what
 * `shardCoreTargets(files, { index: i + 1, total }, workspaceDir)`
 * resolves to, so a CI matrix generated from these bins cannot drift from
 * the gates' own --shard i/n resolution.
 */
export function coreShardPlan(files, total, workspaceDir) {
  return partitionUnits(coreMutationUnits(files, workspaceDir), total);
}

/** Removes and parses a `--shard i/n` / `--shard=i/n` arg pair if present. */
function extractShard(args) {
  const i = args.findIndex(
    (arg) => arg === '--shard' || arg.startsWith('--shard='),
  );
  if (i === -1) return null;
  const inline = args[i].startsWith('--shard=');
  const value = inline ? args[i].slice('--shard='.length) : args[i + 1];
  args.splice(i, inline ? 1 : 2);
  return parseShard(value);
}

/**
 * Parses `<workspaceDir> [--dry-run] [--shard i/n]` for a check-mutation-*.mjs
 * script. Exits 1 with usage on missing/unknown workspace. Returns the
 * registry entry plus the resolved workspace root for runStryker's cwd.
 */
export function resolveMutationWorkspace(scriptName, argv = process.argv) {
  const workspaceDir = argv[2];
  const workspace = MUTATION_WORKSPACES[workspaceDir];

  if (!workspaceDir || workspaceDir.startsWith('--') || !workspace) {
    log.error(
      `Usage: node scripts/${scriptName} <workspaceDir> [--dry-run]\n` +
        `Known workspaces: ${Object.keys(MUTATION_WORKSPACES).join(', ')}`,
    );
    process.exit(1);
  }

  const workspaceRoot = path.join(ROOT, workspaceDir);
  if (!existsSync(workspaceRoot)) {
    log.error(`Unknown workspace dir: ${workspaceDir}`);
    process.exit(1);
  }

  const args = argv.slice(3).filter((arg) => arg !== '--dry-run');
  const shard = extractShard(args);

  return {
    workspaceDir,
    workspace,
    workspaceRoot,
    dryRun: argv.includes('--dry-run'),
    shard,
    // Args after <workspaceDir>, minus our own flags - forwarded to Stryker.
    extraArgs: args,
  };
}
