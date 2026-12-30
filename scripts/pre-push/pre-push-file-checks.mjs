// File-scoped check planning for pre-push-check.mjs: which fast tools run
// against each changed file, in check mode only (lint-staged already
// autofixed at commit time).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chunkFiles } from '../chunk-files.mjs';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

const CODE_EXTS = new Set(['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs']);
const STYLE_EXTS = new Set(['css']);
const DOC_EXTS = new Set(['json', 'jsonc', 'html', 'md', 'mdx', 'yml', 'yaml']);

// Mirrors .oxlintrc.json ignorePatterns / biome.json includes: those tools
// exit nonzero ("no files found") when every file handed to them is ignored,
// so generated contract artifacts must not be routed to them at all.
const GENERATED_API_DIR = 'src/services/api/generated/';
const TOOL_IGNORED_PATHS = {
  oxlint: [GENERATED_API_DIR],
  biome: [GENERATED_API_DIR],
  // eslint.config.ts globalIgnores entries that can hold tracked code
  // files: generated API client + the MSW worker under apps/*/public.
  eslint: [GENERATED_API_DIR, '/public/'],
};

// Typed ESLint needs ~25s per workspace scope (project service cold start
// in the fresh committed worktree); the generic 120s job budget is too
// tight once several scopes lint in parallel on a loaded machine.
const ESLINT_TIMEOUT_MS = 300_000;

// Files vendored from dev-standards are canonical upstream bytes - the drift
// gate polices them, so fast file checks skip them (same rule as
// lint-staged.config.mjs).
const VENDORED_FILES = (() => {
  try {
    const lockfile = JSON.parse(
      readFileSync(path.join(ROOT, '.standards-sync.json'), 'utf8'),
    );
    return new Set(Object.keys(lockfile?.files ?? {}));
  } catch {
    return new Set();
  }
})();

function fileTools(root) {
  const nm = (...parts) => path.join(root, 'node_modules', ...parts);
  return {
    prettier: {
      bin: nm('prettier', 'bin', 'prettier.cjs'),
      checkArgs: [
        '--check',
        '--ignore-path',
        path.join(root, '.prettierignore'),
      ],
    },
    oxlint: {
      bin: nm('oxlint', 'bin', 'oxlint'),
      checkArgs: ['--deny-warnings', '-D', 'correctness', '-D', 'suspicious'],
    },
    biome: {
      bin: nm('@biomejs', 'biome', 'bin', 'biome'),
      checkArgs: ['check'],
    },
    secretlint: {
      bin: nm('secretlint', 'bin', 'secretlint.js'),
      checkArgs: [],
    },
    // File-scoped typed ESLint is the only pre-push coverage of the
    // spec/style rules that live exclusively in eslint.config.ts (e.g.
    // ai-guard/*, @cassioss/*) - oxlint/biome cannot see them, so without
    // this they first fail in CI.
    eslint: {
      bin: nm('eslint', 'bin', 'eslint.js'),
      checkArgs: [],
      timeoutMs: ESLINT_TIMEOUT_MS,
    },
  };
}

function extOf(file) {
  const base = path.posix.basename(file.replaceAll('\\', '/'));
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

export function classifyFile(file) {
  const base = path.posix.basename(file.replaceAll('\\', '/'));
  if (base.includes('.env')) return new Set(['secretlint']);
  const ext = extOf(file);
  if (CODE_EXTS.has(ext)) {
    return new Set(['prettier', 'oxlint', 'biome', 'secretlint', 'eslint']);
  }
  if (STYLE_EXTS.has(ext)) return new Set(['prettier', 'biome']);
  if (DOC_EXTS.has(ext)) return new Set(['prettier', 'secretlint']);
  return new Set();
}

function workspaceScope(file) {
  const normalized = file.replaceAll('\\', '/');
  for (const prefix of [
    'apps/professional-portfolio',
    'apps/job-tracker',
    'apps/almost-apply',
    'packages/ui',
    'packages/i18n',
  ]) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return prefix;
    }
  }
  return 'repo-wide';
}

function jobsForTool({ tool, toolFiles, tools, root, scope }) {
  const { bin, checkArgs } = tools[tool];
  const cwd = scope === 'repo-wide' ? root : path.join(root, scope);
  return chunkFiles(toolFiles).map((chunk) => {
    const args =
      scope === 'repo-wide'
        ? chunk
        : chunk.map((file) =>
            path
              .relative(path.join(root, scope), path.join(root, file))
              .replaceAll('\\', '/'),
          );
    return {
      name: tool,
      scope,
      fileCount: chunk.length,
      argv: [process.execPath, bin, ...checkArgs, ...args],
      cwd,
      ...(tools[tool].timeoutMs ? { timeoutMs: tools[tool].timeoutMs } : {}),
    };
  });
}

function groupToolFiles(files) {
  const grouped = new Map();
  for (const file of files) {
    const scope = workspaceScope(file);
    for (const tool of classifyFile(file)) {
      if (TOOL_IGNORED_PATHS[tool]?.some((p) => file.includes(p))) continue;
      const key = `${scope}\0${tool}`;
      const list = grouped.get(key) ?? [];
      list.push(file);
      grouped.set(key, list);
    }
  }
  return grouped;
}

export function planFileChecks(files, root = ROOT) {
  const tools = fileTools(root);
  const lintableFiles = files.filter(
    (file) => !VENDORED_FILES.has(file.replaceAll('\\', '/')),
  );
  return [...groupToolFiles(lintableFiles)].flatMap(([key, toolFiles]) => {
    const [scope, tool] = key.split('\0');
    return jobsForTool({ tool, toolFiles, tools, root, scope });
  });
}
