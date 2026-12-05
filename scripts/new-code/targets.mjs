// Target classification + test-mapping helpers for check-new-code-tests.mjs.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const SRC_EXT = /\.(?:ts|tsx)$/;
const SCRIPT_EXT = /\.(?:[cm]?js|ts)$/;
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const BARREL_NAME = /^index\.tsx?$/;
const APP_SRC = /^apps\/[^/]+\/src\//;
const PACKAGE = /^packages\/[^/]+\//;
const ROOT_SCRIPTS = /^scripts\//;
const ROOT_ORCHESTRATORS = /^orchestrators\//;

// Scripts that are infrastructure/dev tools, not production code requiring tests
const INFRASTRUCTURE_SCRIPTS = new Set([
  'analyze-bundle.mjs',
  'audit-bundle-budget.mjs',
  'check-mutation-core.mjs',
  'check-mutation-diff.mjs',
  'mutation-targets.mjs',
  'package-vercel.mjs',
]);

// Path segments that mark non-source surfaces (data, generated, e2e, docs).
const EXEMPT_SEGMENTS = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.output',
  '.wxt',
  '.vercel',
  '.stryker-tmp',
  '.memlab',
  '.lighthouseci',
  'playwright-report',
  'test-results',
  'generated',
  'e2e',
  'entrypoints',
  'contract',
  'content',
  'docs',
]);

const LOCKFILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'uv.lock',
]);

const EXEMPT_EXT = /\.(?:json|md|css|html|snap)$/;

function posixBasename(rel) {
  return rel.slice(rel.lastIndexOf('/') + 1);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isLoggerFile(base) {
  return base === 'logger.mjs' || base === 'logger.js';
}

function isInfrastructureScript(rel) {
  const base = posixBasename(rel);
  return INFRASTRUCTURE_SCRIPTS.has(base);
}

export function isExemptPath(rel) {
  const segments = rel.split('/');
  const base = posixBasename(rel);
  if (segments.some((seg) => EXEMPT_SEGMENTS.has(seg))) return true;
  if (base.includes('.config.')) return true;
  if (rel.includes('services/api/generated/')) return true;
  if (LOCKFILES.has(base)) return true;
  if (isLoggerFile(base)) return true;
  if (isInfrastructureScript(rel)) return true;
  return EXEMPT_EXT.test(base);
}

export function scriptKindFor(file) {
  if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
    return ts.ScriptKind.TSX;
  }
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

// A barrel is a module whose every top-level statement is an import or an
// export declaration - no runtime code of its own to test.
export function isPureReexportBarrel(absPath) {
  const sourceFile = ts.createSourceFile(
    absPath,
    readFileSync(absPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(absPath),
  );
  if (sourceFile.statements.length === 0) return false;
  return sourceFile.statements.every(
    (statement) =>
      ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement),
  );
}

function isTypeOnlyStatement(statement) {
  if (
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement)
  ) {
    return true;
  }
  if (ts.isImportDeclaration(statement)) {
    return statement.importClause?.isTypeOnly === true;
  }
  return ts.isExportDeclaration(statement) && statement.isTypeOnly === true;
}

// A type-only module has no runtime statements - interfaces, type aliases,
// and import/export type declarations only. Nothing executes, so no spec
// can cover it; consumed exclusively through `import type` edges.
export function isPureTypeModule(absPath) {
  const sourceFile = ts.createSourceFile(
    absPath,
    readFileSync(absPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(absPath),
  );
  return sourceFile.statements.every(isTypeOnlyStatement);
}

function isNonSourceName(base) {
  return base.endsWith('.d.ts') || TEST_FILE.test(base);
}

function isScriptTarget(rel, base) {
  return (
    (ROOT_SCRIPTS.test(rel) || ROOT_ORCHESTRATORS.test(rel)) &&
    SCRIPT_EXT.test(base)
  );
}

function isAppSourceTarget(rel, base) {
  return APP_SRC.test(rel) && SRC_EXT.test(base);
}

function isPackageSourceFile(rel, base, root) {
  if (!PACKAGE.test(rel) || !SRC_EXT.test(base)) return false;
  if (!BARREL_NAME.test(base)) return true;
  return !isPureReexportBarrel(path.join(root, rel));
}

// .ts/.tsx files that exist on disk and are not pure type modules.
function isRuntimeSourceTarget(rel, base, root) {
  if (!SRC_EXT.test(base)) return false;
  const abs = path.join(root, rel);
  return !(existsSync(abs) && isPureTypeModule(abs));
}

export function isTargetFile(rel, root) {
  if (isExemptPath(rel)) return false;
  const base = posixBasename(rel);
  if (isNonSourceName(base)) return false;
  if (isScriptTarget(rel, base)) return true;
  if (!isRuntimeSourceTarget(rel, base, root)) return false;
  if (isAppSourceTarget(rel, base)) return true;
  return isPackageSourceFile(rel, base, root);
}

// The tree a target's tests must live under: apps scope to src/, packages
// scope to the package root (they have no src/ dir).
const PATH_SEPARATOR = '/';

export function workspaceSourceRoot(target) {
  if (target.startsWith('scripts/')) return 'scripts/';
  if (target.startsWith('orchestrators/')) return 'orchestrators/';
  const segments = target.split('/');
  if (segments[0] === 'apps')
    return `${segments.slice(0, 3).join('/')}${PATH_SEPARATOR}`;
  return `${segments.slice(0, 2).join('/')}${PATH_SEPARATOR}`;
}

function stemOf(rel) {
  return posixBasename(rel).replace(/\.(?:ts|tsx|[cm]?js)$/, '');
}

// Concrete + pattern expectations shown in FAIL output.
function scriptSpecDirectory(target) {
  const directory = path.posix.dirname(target);
  return directory === '.' ? '' : `${directory}/`;
}

function isScriptSurface(target) {
  return target.startsWith('scripts/') || target.startsWith('orchestrators/');
}

export function expectedTestsFor(target) {
  if (isScriptSurface(target)) {
    const name = stemOf(target);
    const directory = scriptSpecDirectory(target);
    return [
      `${directory}${name}.spec.mjs`,
      `or any ${directory}*.spec.mjs containing "${name}"`,
    ];
  }
  const root = workspaceSourceRoot(target);
  const stem = escapeRegExp(stemOf(target));
  return [
    `a sibling ${stemOf(target)}.test.ts(x)/.spec.ts(x)`,
    `or any ${root}** file named ${stem}.{test,spec}.{ts,tsx}`,
  ];
}

// Changed files that map to `target` as its covering test(s).
export function coveringTests(target, changedSet) {
  if (isScriptSurface(target)) {
    const name = stemOf(target);
    const directory = scriptSpecDirectory(target);
    const primary = `${directory}${name}.spec.mjs`;
    return [...changedSet]
      .filter(
        (file) =>
          file === primary ||
          (file.startsWith(directory) &&
            file.split('/').length ===
              directory.split('/').filter(Boolean).length + 1 &&
            file.endsWith('.spec.mjs') &&
            posixBasename(file).includes(name)),
      )
      .toSorted();
  }
  const root = workspaceSourceRoot(target);
  const stem = stemOf(target);
  const testName = new RegExp(
    `^${escapeRegExp(stem)}\\.(?:test|spec)\\.(?:ts|tsx)$`,
  );
  return [...changedSet]
    .filter(
      (file) => file.startsWith(root) && testName.test(posixBasename(file)),
    )
    .toSorted();
}
