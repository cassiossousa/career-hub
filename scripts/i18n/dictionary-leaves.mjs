import ts from 'typescript';
import { createLogger } from '../logger.mjs';
import {
  findDictionaryLiteral,
  spreadResolver,
  unwrap,
} from './dictionary-resolve.mjs';

// Shared AST helpers + locale-dictionary leaf extraction for
// check-translation-usage.mjs. Dictionary-literal resolution (export shapes,
// sibling-section spreads) lives in dictionary-resolve.mjs; this module
// collects the leaf paths. Re-exports keep the historical import surface.

const log = createLogger('dictionary-leaves');

export { parse, unwrap } from './dictionary-resolve.mjs';

export function propName(node) {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return null;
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

function collectEntries(obj, prefix, owner, ctx) {
  for (const prop of obj.properties) {
    if (ts.isSpreadAssignment(prop)) {
      collectSpread(prop, prefix, owner, ctx);
      continue;
    }
    collectPropLeaves(prop, prefix, owner, ctx);
  }
}

function collectPropLeaves(prop, prefix, owner, ctx) {
  if (!ts.isPropertyAssignment(prop)) return;
  const name = propName(prop.name);
  if (name === null) return;
  const key = prefix ? `${prefix}.${name}` : name;
  if (ts.isObjectLiteralExpression(prop.initializer)) {
    collectEntries(prop.initializer, key, owner, ctx);
  } else {
    ctx.leaves.add(key);
  }
}

function collectSpread(prop, prefix, owner, ctx) {
  const inner = unwrap(prop.expression);
  if (!ts.isIdentifier(inner)) return;
  const key = `${owner.fileName}#${inner.text}`;
  if (ctx.seen.has(key)) return;
  ctx.seen.add(key);
  const resolved = ctx.resolveSpread(inner, owner);
  if (resolved !== null) {
    collectEntries(resolved.literal, prefix, resolved.sourceFile, ctx);
  }
}

export function dictionaryLeaves(sourceFile) {
  const literal = findDictionaryLiteral(sourceFile);
  if (literal === null) {
    log.error('check-translation-usage: could not locate dictionary export');
    process.exit(2);
  }
  const ctx = {
    leaves: new Set(),
    seen: new Set(),
    resolveSpread: spreadResolver(),
  };
  collectEntries(literal, '', sourceFile, ctx);
  return ctx.leaves;
}
