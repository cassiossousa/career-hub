/**
 * Single registry of mutation-gated workspaces: which source prefix the
 * diff gate watches and which globs the core gate mutates. A workspace only
 * belongs here once it has a stryker.config.mjs and Jest specs covering the
 * scoped surface - mutating untested code produces a permanently red gate.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from './logger.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = createLogger('mutation-targets');

const MUTATION_WORKSPACES = {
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
      '!src/**/*.spec.ts',
      '!src/**/*.spec.tsx',
      '!src/**/*.test.ts',
      '!src/**/*.test.tsx',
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
      '!src/**/*.spec.ts',
      '!src/**/*.spec.tsx',
      '!src/**/*.test.ts',
      '!src/**/*.test.tsx',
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
      '!src/**/*.spec.ts',
      '!src/**/*.spec.tsx',
      '!src/**/*.test.ts',
      '!src/**/*.test.tsx',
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
 * Parses `<workspaceDir> [--dry-run]` for a check-mutation-*.mjs script.
 * Exits 1 with usage on missing/unknown workspace. Returns the registry
 * entry plus the resolved workspace root for runStryker's cwd.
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

  return {
    workspaceDir,
    workspace,
    workspaceRoot,
    dryRun: argv.includes('--dry-run'),
    // Args after <workspaceDir>, minus our own flags - forwarded to Stryker.
    extraArgs: argv.slice(3).filter((arg) => arg !== '--dry-run'),
  };
}
