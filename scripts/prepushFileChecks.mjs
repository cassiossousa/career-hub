// File-scoped check planning for pre-push-check.mjs: which fast tools run
// against each changed file, in check mode only (lint-staged already
// autofixed at commit time).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chunkFiles } from './chunk-files.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const CODE_EXTS = new Set(['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs']);
const STYLE_EXTS = new Set(['css']);
const DOC_EXTS = new Set(['json', 'jsonc', 'html', 'md', 'mdx', 'yml', 'yaml']);

function fileTools(root) {
  const nm = (...parts) => path.join(root, 'node_modules', ...parts);
  return {
    prettier: {
      bin: nm('prettier', 'bin', 'prettier.cjs'),
      checkArgs: ['--check'],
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
    return new Set(['prettier', 'oxlint', 'biome', 'secretlint']);
  }
  if (STYLE_EXTS.has(ext)) return new Set(['prettier', 'biome']);
  if (DOC_EXTS.has(ext)) return new Set(['prettier', 'secretlint']);
  return new Set();
}

function jobsForTool(tool, toolFiles, tools, root) {
  const { bin, checkArgs } = tools[tool];
  return chunkFiles(toolFiles).map((chunk) => ({
    name: `${tool} (${chunk.length} file${chunk.length === 1 ? '' : 's'})`,
    argv: [process.execPath, bin, ...checkArgs, ...chunk],
    cwd: root,
  }));
}

export function planFileChecks(files, root = ROOT) {
  const tools = fileTools(root);
  const byTool = new Map();
  for (const file of files) {
    for (const tool of classifyFile(file)) {
      const list = byTool.get(tool) ?? [];
      list.push(file);
      byTool.set(tool, list);
    }
  }
  return [...byTool].flatMap(([tool, toolFiles]) =>
    jobsForTool(tool, toolFiles, tools, root),
  );
}
