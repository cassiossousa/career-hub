import ts from 'typescript';
import { isGetDictionaryCall, propName, unwrap } from './dictionary-leaves.mjs';

// Translation-typed base resolution and static member-access paths for
// check-translation-usage.mjs.

function isTranslationRef(node) {
  return (
    ts.isTypeReferenceNode(node) &&
    ts.isIdentifier(node.typeName) &&
    node.typeName.text === 'Translation'
  );
}

function indexedTranslationBase(typeNode) {
  if (!ts.isIndexedAccessTypeNode(typeNode)) return undefined;
  if (!isTranslationRef(typeNode.objectType)) return undefined;
  const index = typeNode.indexType;
  if (!ts.isLiteralTypeNode(index) || !ts.isStringLiteral(index.literal)) {
    return undefined;
  }
  return index.literal.text;
}

/** Base path ('', 'navigation', 'a.b') a Translation-ish type maps to. */
export function translationBase(typeNode) {
  if (!typeNode) return undefined;
  if (isTranslationRef(typeNode)) return '';
  return indexedTranslationBase(typeNode);
}

function memberBaseEntry(member) {
  if (!ts.isPropertySignature(member) && !ts.isPropertyDeclaration(member)) {
    return null;
  }
  const name = propName(member.name);
  if (name === null) return null;
  const base = translationBase(member.type);
  return base === undefined ? null : [name, base];
}

/** member name -> base for every Translation-typed property in `members`. */
export function memberBases(members) {
  const map = new Map();
  for (const member of members ?? []) {
    const entry = memberBaseEntry(member);
    if (entry !== null) map.set(entry[0], entry[1]);
  }
  return map;
}

/**
 * Static property path of a member-access chain. Returns the leftmost
 * root node plus the dotted segments after it. A non-literal element
 * access (`a.b[c].d`) truncates the chain at the dynamic boundary - the
 * segments collected so far belong to the indexed value, not the
 * dictionary, so they are discarded and the inner path is returned.
 */
const DYNAMIC_ACCESS = Symbol('dynamic-access');

function propertyAccessStep(node, segments) {
  if (!ts.isPropertyAccessExpression(node)) return null;
  segments.unshift(node.name.text);
  return unwrap(node.expression);
}

function elementAccessStep(node, segments) {
  if (!ts.isElementAccessExpression(node)) return null;
  const arg = node.argumentExpression
    ? unwrap(node.argumentExpression)
    : undefined;
  if (arg && ts.isStringLiteral(arg)) {
    segments.unshift(arg.text);
    return unwrap(node.expression);
  }
  return DYNAMIC_ACCESS;
}

function accessStep(node, segments) {
  return (
    propertyAccessStep(node, segments) ?? elementAccessStep(node, segments)
  );
}

export function accessPath(node) {
  const segments = [];
  let current = unwrap(node);
  for (;;) {
    const next = accessStep(current, segments);
    if (next === DYNAMIC_ACCESS) return accessPath(current.expression);
    if (next === null) break;
    current = next;
  }
  return { root: current, segments };
}

/**
 * Resolve the leftmost root of an expression to a dictionary base path
 * ('' = whole dictionary), or undefined when it is not dictionary-derived.
 */
export function rootBase(node, aliases) {
  const inner = unwrap(node);
  if (ts.isIdentifier(inner)) {
    if (inner.text === 'messages') return '';
    return aliases.get(inner.text);
  }
  if (isGetDictionaryCall(inner)) return '';
  return undefined;
}
