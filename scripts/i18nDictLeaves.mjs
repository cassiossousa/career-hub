import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Shared AST helpers + locale-dictionary leaf extraction for
// check-i18n-usage.mjs. Split out so each module stays under the
// repo-wide 240-line cap; the gate script remains the entry point.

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

export function propName(node) {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return null;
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

export function isUseTranslationCall(node) {
  const inner = unwrap(node);
  return (
    ts.isCallExpression(inner) &&
    ts.isIdentifier(inner.expression) &&
    inner.expression.text === 'useTranslation'
  );
}

export function isGetDictionaryCall(node) {
  const inner = unwrap(node);
  return (
    ts.isCallExpression(inner) &&
    ts.isIdentifier(inner.expression) &&
    inner.expression.text === 'getDictionary'
  );
}

function defineMessagesArg(expr) {
  if (
    !ts.isCallExpression(expr) ||
    !ts.isIdentifier(expr.expression) ||
    expr.expression.text !== 'defineMessages' ||
    expr.arguments.length !== 1 ||
    !ts.isIdentifier(expr.arguments[0])
  ) {
    return null;
  }
  return expr.arguments[0];
}

// `export default en` or `export default defineMessages(en)`.
function exportedDictName(expression) {
  const inner = unwrap(expression);
  const target = defineMessagesArg(inner) ?? inner;
  return ts.isIdentifier(target) ? target.text : null;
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
    ts.isIdentifier(node.name) &&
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

function collectPropLeaves(prop, prefix, leaves, collect) {
  if (!ts.isPropertyAssignment(prop)) return;
  const name = propName(prop.name);
  if (name === null) return;
  const key = prefix ? `${prefix}.${name}` : name;
  if (ts.isObjectLiteralExpression(prop.initializer)) {
    collect(prop.initializer, key);
  } else {
    leaves.add(key);
  }
}

export function dictionaryLeaves(sourceFile) {
  const dictName = findDictName(sourceFile);
  if (dictName === null) {
    console.error('check-i18n-usage: could not locate dictionary export');
    process.exit(2);
  }
  const literal = findDictLiteral(sourceFile, dictName);
  if (literal === null) {
    console.error('check-i18n-usage: dictionary object literal not found');
    process.exit(2);
  }
  const leaves = new Set();
  const collect = (obj, prefix) => {
    for (const prop of obj.properties) {
      collectPropLeaves(prop, prefix, leaves, collect);
    }
  };
  collect(literal, '');
  return leaves;
}
