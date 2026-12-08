import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Locale-dictionary literal resolution for check-translation-usage.mjs: finds the
// dictionary object literal behind `export default` / `export const
// dictionary` (inline, identifier, or defineMessages-wrapped) and follows
// `...section` spreads into sibling locale-section files. Split from
// dictionary-leaves.mjs for the repo-wide 240-line cap.

export function parse(file) {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
}

export function unwrap(node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function defineMessagesArg(expr) {
  if (!ts.isCallExpression(expr)) return null;
  const callee = expr.expression;
  const soleArg = expr.arguments.length === 1 ? expr.arguments[0] : null;
  if (
    !ts.isIdentifier(callee) ||
    callee.text !== 'defineMessages' ||
    !ts.isIdentifier(soleArg)
  ) {
    return null;
  }
  return soleArg;
}

// `export default en` / `export default defineMessages(en)`, or the
// named-export equivalents `export const dictionary = en` /
// `export const dictionary = defineMessages(en)`.
function exportedDictName(expression) {
  const inner = unwrap(expression);
  const target = defineMessagesArg(inner) ?? inner;
  return ts.isIdentifier(target) ? target.text : null;
}

function isExportedDecl(node) {
  const statement = node.parent?.parent;
  return (
    ts.isVariableStatement(statement) &&
    (statement.modifiers ?? []).some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    )
  );
}

function literalFromExportedDecl(node, sourceFile) {
  if (node.initializer === undefined) return null;
  const inner = unwrap(node.initializer);
  if (ts.isObjectLiteralExpression(inner)) return inner;
  const dictName = exportedDictName(node.initializer);
  return dictName === null ? null : findDictLiteral(sourceFile, dictName);
}

function findExportedDictLiteral(sourceFile) {
  let literal = null;
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      isExportedDecl(node) &&
      literal === null
    ) {
      literal = literalFromExportedDecl(node, sourceFile);
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(sourceFile, visit);
  return literal;
}

function findDictName(sourceFile) {
  let dictName = null;
  const visit = (node) => {
    if (ts.isExportAssignment(node) && !node.isExportEquals) {
      dictName = exportedDictName(node.expression) ?? dictName;
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(sourceFile, visit);
  return dictName;
}

function isDictLiteralDeclaration(node, dictName) {
  return (
    ts.isVariableDeclaration(node) &&
    node.name.text === dictName &&
    node.initializer !== undefined &&
    ts.isObjectLiteralExpression(node.initializer)
  );
}

function findDictLiteral(sourceFile, dictName) {
  let literal = null;
  const visit = (node) => {
    if (isDictLiteralDeclaration(node, dictName) && node.initializer) {
      literal = node.initializer;
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(sourceFile, visit);
  return literal;
}

export function findDictionaryLiteral(sourceFile) {
  return (
    findExportedDictLiteral(sourceFile) ??
    (() => {
      const dictName = findDictName(sourceFile);
      return dictName === null ? null : findDictLiteral(sourceFile, dictName);
    })()
  );
}

function addNamedImports(moduleSpecifier, importClause, bindings) {
  const named = importClause?.namedBindings;
  if (named === undefined || !ts.isNamedImports(named)) return;
  for (const element of named.elements) {
    bindings.set(element.name.text, {
      module: moduleSpecifier,
      imported: (element.propertyName ?? element.name).text,
    });
  }
}

// `import { core } from './en/core'` -> local name -> module + imported name.
function importBindings(sourceFile) {
  const bindings = new Map();
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      continue;
    }
    addNamedImports(
      statement.moduleSpecifier.text,
      statement.importClause,
      bindings,
    );
  }
  return bindings;
}

function resolveLocalFile(specifier, fromFile) {
  const base = path.resolve(path.dirname(fromFile), specifier);
  for (const candidate of [
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function findNamedLiteral(sourceFile, name) {
  let literal = null;
  const visit = (node) => {
    if (
      literal === null &&
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name
    ) {
      literal = literalFromExportedDecl(node, sourceFile);
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(sourceFile, visit);
  return literal;
}

function spreadTarget(identifier, sourceFile, load) {
  const binding = importBindings(sourceFile).get(identifier.text);
  if (binding === undefined || !sourceFile.fileName) return null;
  const target = resolveLocalFile(binding.module, sourceFile.fileName);
  if (target === null) return null;
  const targetAst = load(target);
  if (targetAst === null) return null;
  return {
    targetAst,
    imported: binding.imported,
    key: `${target}#${binding.imported}`,
  };
}

// Resolves `...section` spreads in dictionary literals: the identifier is
// an import from a sibling locale-section file whose exported const holds
// the nested literal. Returns { literal, sourceFile } or null.
export function spreadResolver() {
  const fileCache = new Map();
  const literalCache = new Map();
  const load = (file) => {
    if (!fileCache.has(file)) {
      let entry = null;
      try {
        entry = parse(file);
      } catch {
        entry = null;
      }
      fileCache.set(file, entry);
    }
    return fileCache.get(file);
  };
  return (identifier, sourceFile) => {
    const target = spreadTarget(identifier, sourceFile, load);
    if (target === null) return null;
    if (!literalCache.has(target.key)) {
      literalCache.set(
        target.key,
        findNamedLiteral(target.targetAst, target.imported),
      );
    }
    const literal = literalCache.get(target.key);
    if (literal === null || literal === undefined) return null;
    return { literal, sourceFile: target.targetAst };
  };
}
