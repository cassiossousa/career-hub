/**
 * Single registry of mutation-gated workspaces: which source prefix the
 * diff gate watches and which globs the core gate mutates. A workspace only
 * belongs here once it has a stryker.config.mjs and Jest specs covering the
 * scoped surface - mutating untested code produces a permanently red gate.
 */
import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { createLogger } from './logger.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEIGHTS_PATH = fileURLToPath(
  new URL('../mutation-shard-weights.json', import.meta.url),
);
const log = createLogger('mutation-targets');

const SRC_SPEC_EXCLUDES = [
  '!src/**/*.spec.ts',
  '!src/**/*.spec.tsx',
  '!src/**/*.test.ts',
  '!src/**/*.test.tsx',
];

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
      '!**/*.d.ts',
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
      '!**/*.d.ts',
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

let weightsCache;

const META_KEYS = ['mutantsPerLine', 'coverTestsPerMutant'];

function sanitizeMeta(meta) {
  for (const key of META_KEYS) {
    if (!Number.isFinite(meta[key])) meta[key] = 0;
  }
}

/** Coerces hand-edited meta ratios to finite numbers; files weights are validated per lookup. */
function sanitizeWeights(data) {
  for (const entry of Object.values(data ?? {})) {
    if (entry?.meta) sanitizeMeta(entry.meta);
  }
  return data;
}

/**
 * Loads mutation-shard-weights.json once per process. A missing or
 * corrupt file yields null - sharding falls back to LOC weights, which
 * still beats file-count round-robin.
 */
function loadShardWeights() {
  if (weightsCache !== undefined) return weightsCache;
  try {
    weightsCache = sanitizeWeights(
      JSON.parse(readFileSync(WEIGHTS_PATH, 'utf8')),
    );
  } catch {
    weightsCache = null;
  }
  return weightsCache;
}

function countLines(text) {
  return text.split(/\r?\n/).length;
}

/**
 * Three-tier file cost estimate, in "covering spec-test runs" units:
 * 1. committed report weight (mutation-shard-weights.json)
 * 2. LOC x workspace density ratios for files added since the last
 *    weights regeneration
 * 3. raw LOC when no weights exist at all
 */
function densityEstimate(meta, loc) {
  if (!meta || meta.mutantsPerLine <= 0 || loc <= 0) return null;
  return Math.max(
    1,
    Math.ceil(loc * meta.mutantsPerLine * (1 + meta.coverTestsPerMutant)),
  );
}

export function estimateFileWeight(rel, weightsEntry, loc) {
  const known = weightsEntry?.files?.[rel];
  if (Number.isFinite(known)) return Math.max(1, known);
  return densityEstimate(weightsEntry?.meta, loc) ?? Math.max(1, loc);
}

/**
 * Type-only modules (export type/interface, import type) transpile to an
 * empty `export {};` - Stryker instruments 0 mutants, so their true shard
 * cost is ~zero regardless of line count, and a diff targeting only such
 * files exits "No tests were executed". Generated contracts like
 * services/api/generated/openapi.ts are 9k lines of pure types; weighting
 * them by LOC would pin a whole shard to a file that finishes instantly.
 */
export function emitsRuntimeCode(workspaceRoot, rel) {
  let source;
  try {
    source = readFileSync(path.join(workspaceRoot, rel), 'utf8');
  } catch {
    return true;
  }
  const { outputText } = ts.transpileModule(source, {
    fileName: rel,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      // Without this a leading comment survives transpile and a pure-type
      // module looks like it emits runtime code.
      removeComments: true,
    },
  });
  return outputText.replaceAll('export {};', '').trim() !== '';
}

const resolverCache = new Map();

/** Cached weight resolver for one workspace's file list. */
function buildWeightResolver(workspaceDir) {
  const entry = loadShardWeights()?.[workspaceDir];
  const workspaceRoot = path.join(ROOT, workspaceDir);
  const locCache = new Map();
  const locOf = (rel) => {
    if (!locCache.has(rel)) {
      let loc = 0;
      if (emitsRuntimeCode(workspaceRoot, rel)) {
        try {
          loc = countLines(readFileSync(path.join(workspaceRoot, rel), 'utf8'));
        } catch {
          // File vanished between glob and weight - weight it minimal.
        }
      }
      locCache.set(rel, loc);
    }
    return locCache.get(rel);
  };
  return (rel) => estimateFileWeight(rel, entry, locOf(rel));
}

function weightResolver(workspaceDir) {
  if (!resolverCache.has(workspaceDir)) {
    resolverCache.set(workspaceDir, buildWeightResolver(workspaceDir));
  }
  return resolverCache.get(workspaceDir);
}

/**
 * LPT (longest-processing-time) greedy bin-packing: heaviest files claim
 * the lightest shard first, ties broken by path then shard index so the
 * partition is deterministic. Returns bins as { files, load } sorted by
 * shard index; every input file lands in exactly one bin.
 */
export function partitionFiles(files, total, weightOf) {
  const bins = Array.from({ length: total }, () => ({ load: 0, files: [] }));
  const ordered = files
    .map((file) => ({ file, weight: weightOf(file) }))
    .toSorted((a, b) => b.weight - a.weight || (a.file < b.file ? -1 : 1));
  for (const { file, weight } of ordered) {
    let lightest = bins[0];
    for (const bin of bins) {
      if (bin.load < lightest.load) lightest = bin;
    }
    lightest.files.push(file);
    lightest.load += weight;
  }
  for (const bin of bins) bin.files = bin.files.toSorted();
  return bins;
}

/** Time-balanced shard split - replaces count round-robin. */
export function shardFiles(files, shard, workspaceDir) {
  return partitionFiles(files, shard.total, weightResolver(workspaceDir))[
    shard.index - 1
  ].files;
}

/** Prints the per-shard estimate table both mutation gates show on --dry-run. */
export function logShardSummary(logger, files, total, workspaceDir) {
  for (const [i, bin] of partitionFiles(
    files,
    total,
    weightResolver(workspaceDir),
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
