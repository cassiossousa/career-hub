#!/usr/bin/env node
// Measurement reporter for the gate-efficacy hill: regenerates the
// gate inventory skeleton from standards.config.json wiring plus
// filesystem spec presence. Deterministic - filesystem/git-config reads
// only, stable ordering, no wall-clock. NOT a gate: it reports, it does
// not fail (exit 0 always unless the repo layout itself is broken).
//
// Usage: node scripts/gate-inventory.mjs [--root <dir>] [--json]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { resolveRootArg } from './repo-root.mjs';
import { invokedAsScript } from './script-cli.mjs';

const SCRIPT_EXT = '.mjs';
const SPEC_EXTS = ['.spec.mjs', '.spec.ts', '.spec.tsx'];
// Ephemeral/build dirs never hold canonical specs: stryker sandboxes carry
// full-tree copies whose specs would otherwise be credited to real gates,
// and dot-dirs (.output, .wxt, .vercel) are all generated.
const SKIP_DIRS = new Set(['node_modules', 'coverage', 'dist']);

const isSkippableDir = (name) => name.startsWith('.') || SKIP_DIRS.has(name);

function childEntries(dir, entry, keep) {
  const full = path.join(dir, entry.name);
  if (entry.isDirectory()) {
    return isSkippableDir(entry.name) ? [] : walk(full, keep);
  }
  return keep(entry.name) ? [full] : [];
}

function walk(dir, keep) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    childEntries(dir, entry, keep),
  );
}

const walkMjs = (dir) =>
  walk(dir, (name) => name.endsWith(SCRIPT_EXT)).toSorted();

const walkSpecs = (dir) =>
  walk(dir, (name) => SPEC_EXTS.some((ext) => name.endsWith(ext)));

// A spec "covers" a script when it sits next to it (<name>.spec.*) or when
// a spec file references the script by filename (the job-tracker
// src/test/*.spec.ts convention for app-coupled gates, e.g.
// appScript('check-api-mocks.mjs')). Matching the full '<name>.mjs' token
// keeps common-word basenames like 'walk' from false-matching.
function specCoverage(scriptPath, specContents) {
  const base = path.basename(scriptPath, SCRIPT_EXT);
  const dir = path.dirname(scriptPath);
  for (const ext of SPEC_EXTS) {
    if (existsSync(path.join(dir, `${base}${ext}`))) {
      return path.join(dir, `${base}${ext}`);
    }
  }
  const needle = new RegExp(
    `(^|[^A-Za-z0-9_-])${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.mjs([^A-Za-z0-9_-]|$)`,
  );
  for (const { file, text } of specContents) {
    if (needle.test(text)) return file;
  }
  return null;
}

function suiteStepName(step) {
  return typeof step === 'string' ? step.split('|')[0] : step?.name;
}

function suiteSteps(config) {
  const suites = config?.gateConfig?.verify?.suites ?? {};
  return new Set(
    Object.values(suites).flat().map(suiteStepName).filter(Boolean),
  );
}

// Text presence in wiring surfaces: verify suites, CI workflows, pre-push
// gate table, lint-staged, and package.json script names.
function wiringSurfaces(root) {
  const surfaces = {};
  const read = (rel) => {
    try {
      return readFileSync(path.join(root, rel), 'utf8');
    } catch {
      return '';
    }
  };
  surfaces.suites = suiteSteps(
    JSON.parse(read('standards.config.json') || '{}'),
  );
  surfaces.ci = read('.github/workflows/ci.yml');
  surfaces.prePush = read('scripts/pre-push/pre-push-gates.mjs');
  surfaces.lintStaged = read('lint-staged.config.mjs');
  surfaces.pkg = read('package.json');
  return surfaces;
}

function isWired(scriptName, pkgScriptName, surfaces) {
  if (surfaces.suites.has(pkgScriptName)) return 'suite';
  const hay = [
    surfaces.ci,
    surfaces.prePush,
    surfaces.lintStaged,
    surfaces.pkg,
  ].join('\n');
  if (hay.includes(scriptName) || hay.includes(pkgScriptName)) return 'hook/ci';
  return null;
}

// package.json script name -> script file, for gates invoked via npm run.
function pkgScriptFiles(root) {
  try {
    const pkg = JSON.parse(
      readFileSync(path.join(root, 'package.json'), 'utf8'),
    );
    const map = new Map();
    for (const [name, cmd] of Object.entries(pkg.scripts ?? {})) {
      const m = /node\s+(\S+\.mjs)/.exec(cmd);
      if (m) map.set(name, m[1]);
    }
    return map;
  } catch {
    return new Map();
  }
}

function readSpecFiles(root) {
  return [
    ...walkSpecs(path.join(root, 'scripts')),
    ...walkSpecs(path.join(root, 'orchestrators')),
    ...walkSpecs(path.join(root, 'apps')),
    ...walkSpecs(path.join(root, 'packages')),
  ].map((file) => {
    try {
      return { file, text: readFileSync(file, 'utf8') };
    } catch {
      return { file, text: '' };
    }
  });
}

function workspaceScriptDirs(root, workspace) {
  const base = path.join(root, workspace);
  if (!existsSync(base)) return [];
  return readdirSync(base)
    .filter((n) => statSync(path.join(base, n)).isDirectory())
    .map((n) => path.join(base, n, 'scripts'));
}

function scriptDirs(root) {
  return [
    path.join(root, 'scripts'),
    path.join(root, 'orchestrators'),
    ...workspaceScriptDirs(root, 'apps'),
    ...workspaceScriptDirs(root, 'packages'),
  ];
}

function pkgScriptNameFor(rel, file, pkgScripts) {
  return [...pkgScripts.entries()].find(
    ([, target]) =>
      target.replaceAll('\\', '/') === rel ||
      target.endsWith(`/${path.basename(file)}`),
  )?.[0];
}

function verdictFor(spec, wired) {
  if (spec && wired) return 'ok';
  if (spec) return 'spec-unwired';
  return wired ? 'NO-SPEC' : 'orphan';
}

function inventoryRow(file, ctx) {
  const rel = path.relative(ctx.root, file).replaceAll('\\', '/');
  const base = path.basename(file, SCRIPT_EXT);
  if (base.endsWith('.spec')) return null;
  const spec = specCoverage(file, ctx.specFiles);
  const pkgName = pkgScriptNameFor(rel, file, ctx.pkgScripts);
  const wired = isWired(base, pkgName, ctx.surfaces);
  return {
    file: rel,
    script: pkgName ?? base,
    spec: spec ? path.relative(ctx.root, spec).replaceAll('\\', '/') : null,
    wired,
    verdict: verdictFor(spec, wired),
  };
}

export function collectInventory(root) {
  const ctx = {
    root,
    surfaces: wiringSurfaces(root),
    pkgScripts: pkgScriptFiles(root),
    specFiles: readSpecFiles(root),
  };
  const rows = [];
  for (const dir of scriptDirs(root)) {
    for (const file of walkMjs(dir)) {
      const row = inventoryRow(file, ctx);
      if (row) rows.push(row);
    }
  }
  return rows.toSorted((a, b) => a.file.localeCompare(b.file));
}

function renderMarkdown(rows) {
  const counts = {};
  for (const r of rows) counts[r.verdict] = (counts[r.verdict] ?? 0) + 1;
  const lines = [
    '| File | Script | Spec | Wired | Verdict |',
    '| ---- | ------ | ---- | ----- | ------- |',
    ...rows.map(
      (r) =>
        `| \`${r.file}\` | ${r.script} | ${r.spec ? `\`${r.spec}\`` : '-'} | ${r.wired ?? '-'} | **${r.verdict}** |`,
    ),
    '',
    `Totals: ${Object.entries(counts)
      .map(([k, v]) => `${k}=${v}`)
      .join(', ')}`,
  ];
  return lines.join('\n');
}

if (invokedAsScript(import.meta.url)) {
  const root = resolveRootArg();
  const rows = collectInventory(root);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    console.log(renderMarkdown(rows));
  }
}
