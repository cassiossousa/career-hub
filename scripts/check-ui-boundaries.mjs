#!/usr/bin/env node
// check-ui-boundaries.mjs - mechanical half of the component-reuse doctrine
// (clean-frontend-change Step 3.5, ui-ux-guidelines section 13.8-10,
// hill: component-reuse):
//
//   1. packages/ui stays app-agnostic (labels-via-props + module
//      boundary): no react-router*, zustand, @career-hub/*, or '@/'
//      alias imports, and no relative import may escape the package.
//   2. Every packages/* workspace keeps relative imports inside its own
//      package root (no ../../apps or ../../<sibling-package> reaches).
//   3. Apps import @career-hub/ui only through the exports-map subpaths
//      (components|theme|pdf|content-tokens|testkit) - never deep paths -
//      and @career-hub/ui/testkit is test scaffolding, allowed only in
//      spec/test/fixture files. App relative imports may not escape the
//      app directory (blocks ../../packages/ui/... bypasses of the
//      exports map).
//
// The judgment half of the doctrine (two-consumer promotion gate,
// composition-over-prop-overload) is not machine-checkable and stays
// review-enforced via the skills above; knip covers zero-consumer
// exports. This gate covers what a machine can prove.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { createLogger } from './logger.mjs';
import { resolveRootArg } from './repo-root.mjs';
import { walk } from './walk.mjs';

const log = createLogger('check-ui-boundaries');
const ROOT = resolveRootArg();

// TypeScript sources only - the doctrine governs shipped UI code; .mjs/.cjs
// files under these trees are tooling configs (stryker, jest), not UI.
const SOURCE_EXT = /\.[cm]?tsx?$/;
const DECLARATION_EXT = /\.d\.[cm]?ts$/;

// Exact subpath exports declared in packages/ui/package.json. Anything
// else under @career-hub/ui/ is a deep import the exports map forbids.
const UI_SUBPATHS = new Set([
  'components',
  'theme',
  'pdf',
  'content-tokens',
  'testkit',
]);
const UI_SPECIFIER = '@career-hub/ui';

// App-coupled or app-alias specifiers banned inside packages/ui: stores,
// routers, sibling workspace packages (incl. @career-hub/i18n), and the
// apps' '@/' tsconfig alias. Labels and dependencies arrive via props.
const UI_FORBIDDEN_BARE = /^(?:react-router|zustand|@career-hub\/|@\/)/;

// Test scaffolding may import testkit: spec/test files, *Fixture.*
// modules, and anything under a test-ish path segment.
const TEST_PATH =
  /\.(?:spec|test)\.[jt]sx?$|Fixture\.[jt]sx?$|(^|\/)(?:e2e|test|testkit|__tests__|__mocks__|fixtures|__fixtures__|testdata|test-utils)(\/|$)/;
const isTestPath = (rel) => TEST_PATH.test(rel);

function scriptKindFor(rel) {
  if (rel.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (rel.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (/\.[cm]?ts$/.test(rel)) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

// All static module specifiers: import/export ... from, side-effect
// imports, dynamic import(), and require() calls.
function specifiersOf(file, rel) {
  const sf = ts.createSourceFile(
    rel,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(rel),
  );
  const specs = [];
  const visit = (node) => {
    const spec = moduleSpecifierOf(node) ?? callSpecifierOf(node);
    if (spec !== null) specs.push(spec);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return specs;
}

// Static specifier on import/export declarations.
function moduleSpecifierOf(node) {
  if (
    (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
    node.moduleSpecifier !== undefined &&
    ts.isStringLiteral(node.moduleSpecifier)
  ) {
    return node.moduleSpecifier.text;
  }
  return null;
}

function isRequireExpression(expr) {
  return ts.isIdentifier(expr) && expr.text === 'require';
}

// Dynamic import('x') / require('x') specifier.
function callSpecifierOf(node) {
  if (!ts.isCallExpression(node)) return null;
  const expr = node.expression;
  const isModuleCall =
    expr.kind === ts.SyntaxKind.ImportKeyword || isRequireExpression(expr);
  const arg = node.arguments[0];
  if (!isModuleCall || arg === undefined || !ts.isStringLiteral(arg)) {
    return null;
  }
  return arg.text;
}

// True when a relative specifier resolves outside `rootDir`.
function escapesRoot(rootDir, importerFile, spec) {
  const resolved = path.resolve(path.dirname(importerFile), spec);
  const rel = path.relative(rootDir, resolved);
  return (
    rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)
  );
}

const violations = [];

function report(rel, spec, reason) {
  violations.push(`${rel}: '${spec}' - ${reason}`);
}

function relOf(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

function isSourceFile(rel) {
  return SOURCE_EXT.test(rel) && !DECLARATION_EXT.test(rel);
}

function* sourceFiles(dir) {
  if (!existsSync(dir)) return;
  for (const file of walk(dir)) {
    if (isSourceFile(relOf(file))) yield file;
  }
}

function checkRelativeEscape({ rel, file, spec, rootDir, escapeLabel }) {
  if (!spec.startsWith('.') || !escapesRoot(rootDir, file, spec)) return;
  report(rel, spec, `relative import escapes ${escapeLabel}`);
}

function checkUiPuritySpecifier(rel, spec, uiPurity) {
  if (!uiPurity || !UI_FORBIDDEN_BARE.test(spec)) return;
  report(
    rel,
    spec,
    'packages/ui must not import app-coupled modules ' +
      '(stores, routers, workspace packages, @/ alias) - inject via props',
  );
}

function scanPackage(pkgDir, pkgRel, { uiPurity }) {
  for (const file of sourceFiles(pkgDir)) {
    const rel = relOf(file);
    for (const spec of specifiersOf(file, rel)) {
      checkRelativeEscape({
        rel,
        file,
        spec,
        rootDir: pkgDir,
        escapeLabel: `${pkgRel}/`,
      });
      checkUiPuritySpecifier(rel, spec, uiPurity);
    }
  }
}

function isUiSpecifier(spec) {
  return spec === UI_SPECIFIER || spec.startsWith(`${UI_SPECIFIER}/`);
}

function checkUiImport(rel, spec) {
  const subpath = spec.slice(UI_SPECIFIER.length + 1);
  if (!UI_SUBPATHS.has(subpath)) {
    report(
      rel,
      spec,
      'deep import - use an exports-map subpath ' +
        `(${[...UI_SUBPATHS].join(', ')})`,
    );
    return;
  }
  if (subpath === 'testkit' && !isTestPath(rel)) {
    report(
      rel,
      spec,
      'testkit is test scaffolding - import it only from ' +
        'spec/test/fixture files',
    );
  }
}

function scanAppFile(file, appDir, appRel) {
  const rel = relOf(file);
  for (const spec of specifiersOf(file, rel)) {
    if (isUiSpecifier(spec)) {
      checkUiImport(rel, spec);
      continue;
    }
    checkRelativeEscape({
      rel,
      file,
      spec,
      rootDir: appDir,
      escapeLabel:
        `${appRel}/ - use package specifiers instead of reaching ` +
        'into other workspaces',
    });
  }
}

function scanApp(appDir, appRel) {
  // UI surface lives in src/ (and entrypoints/ for almost-apply); app
  // root configs (vite/playwright/wxt) are tooling, not shipped UI.
  for (const sub of ['src', 'entrypoints']) {
    for (const file of sourceFiles(path.join(appDir, sub))) {
      scanAppFile(file, appDir, appRel);
    }
  }
}

const appsDir = path.join(ROOT, 'apps');
if (existsSync(appsDir)) {
  for (const entry of readdirSync(appsDir, { withFileTypes: true }).toSorted(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    if (entry.isDirectory()) {
      scanApp(path.join(appsDir, entry.name), `apps/${entry.name}`);
    }
  }
}

const packagesDir = path.join(ROOT, 'packages');
if (existsSync(packagesDir)) {
  for (const entry of readdirSync(packagesDir, {
    withFileTypes: true,
  }).toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const pkgDir = path.join(packagesDir, entry.name);
    scanPackage(pkgDir, `packages/${entry.name}`, {
      uiPurity: entry.name === 'ui',
    });
  }
}

if (violations.length > 0) {
  for (const violation of violations) log.error(violation);
  log.error(
    `UI boundary check failed: ${violations.length} violation(s). ` +
      'See clean-frontend-change Step 3.5 and ui-ux-guidelines section 13.',
  );
  process.exit(1);
}

log.info('UI boundary check OK');
