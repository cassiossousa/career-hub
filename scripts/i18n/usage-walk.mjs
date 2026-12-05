import ts from 'typescript';
import { createLogger } from '../logger.mjs';
import { accessPath, rootBase } from './access-paths.mjs';
import { unwrap } from './dictionary-leaves.mjs';
import { sweepAliases, visitBindings } from './usage-bindings.mjs';

// Usage recording for check-translation-usage.mjs: walks a source file's AST and
// collects every dictionary access path into ctx.usages.

const log = createLogger('usage-walk');
const BINDING_NAME_CHECKS = [
  (parent, node) => ts.isVariableDeclaration(parent) && parent.name === node,
  (parent, node) => ts.isParameter(parent) && parent.name === node,
  (parent, node) =>
    ts.isBindingElement(parent) &&
    (parent.name === node || parent.propertyName === node),
  (parent) => ts.isImportSpecifier(parent),
  (parent) => ts.isImportClause(parent),
  (parent) => ts.isNamespaceImport(parent),
  (parent) => ts.isExportSpecifier(parent),
];

function isBindingName(node) {
  const parent = node.parent;
  if (!parent) return true;
  return BINDING_NAME_CHECKS.some((check) => check(parent, node));
}

// Identifiers inside a member-access chain are covered by the
// PropertyAccess/ElementAccess visit - the bare-identifier pass must
// skip them or every `t.x` would mark t's whole subtree as used.
function isAccessPart(node) {
  const parent = node.parent;
  if (!parent) return false;
  return (
    (ts.isPropertyAccessExpression(parent) &&
      (parent.name === node || parent.expression === node)) ||
    (ts.isElementAccessExpression(parent) && parent.expression === node)
  );
}

const MEMBER_NAME_CHECKS = [
  (parent, node) =>
    ts.isPropertyAccessExpression(parent) && parent.name === node,
  (parent, node) => ts.isPropertyAssignment(parent) && parent.name === node,
  (parent, node) => ts.isPropertySignature(parent) && parent.name === node,
  (parent, node) => ts.isPropertyDeclaration(parent) && parent.name === node,
  (parent, node) => ts.isEnumMember(parent) && parent.name === node,
  (parent, node) => ts.isJsxAttribute(parent) && parent.name === node,
  (parent) => ts.isQualifiedName(parent),
  (parent) => ts.isTypeReferenceNode(parent),
];

function isMemberName(node) {
  const parent = node.parent;
  if (!parent) return false;
  return MEMBER_NAME_CHECKS.some((check) => check(parent, node));
}

function addUsage(ctx, base, segments) {
  ctx.usages.add([base, ...segments].filter(Boolean).join('.'));
}

function isInnerAccessLink(node) {
  const parent = node.parent;
  return (
    parent !== undefined &&
    (ts.isPropertyAccessExpression(parent) ||
      ts.isElementAccessExpression(parent)) &&
    parent.expression === node
  );
}

function accessUsageSegments(node, segments) {
  if (!ts.isElementAccessExpression(node)) return segments;
  const arg = node.argumentExpression
    ? unwrap(node.argumentExpression)
    : undefined;
  return arg && ts.isStringLiteral(arg) ? [...segments, arg.text] : segments;
}

function recordAccessUsage(ctx, node) {
  // Only the outermost link of an access chain records a usage -
  // inner links (`messages.common` inside `messages.common.cancel`)
  // would otherwise mark whole subtrees as used.
  if (isInnerAccessLink(node)) return;
  const target = ts.isElementAccessExpression(node) ? node.expression : node;
  const { root, segments } = accessPath(target);
  const base = rootBase(root, ctx.aliases);
  if (base === undefined) return;
  addUsage(ctx, base, accessUsageSegments(node, segments));
}

function isDictionaryReference(node) {
  return (
    ts.isIdentifier(node) &&
    !isBindingName(node) &&
    !isMemberName(node) &&
    !isAccessPart(node)
  );
}

function recordIdentifierUsage(ctx, node) {
  if (!isDictionaryReference(node)) return;
  const base = ctx.aliases.get(node.text);
  // Bare (non-member) use of a subtree alias means it was passed
  // wholesale - every leaf beneath the base is potentially read.
  // Root aliases ('' base) are ignored: the receiving function's own
  // Translation-typed parameter accounts for the access.
  if (base !== undefined && base !== '') ctx.usages.add(base);
}

function visitUsageNode(ctx, node) {
  if (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    recordAccessUsage(ctx, node);
  }
  recordIdentifierUsage(ctx, node);
  ts.forEachChild(node, (child) => visitUsageNode(ctx, child));
}

export function collectFileUsages(sourceFile, namedTypeMembers) {
  const ctx = {
    aliases: new Map(), // local name -> dictionary base path
    usages: new Set(),
    namedTypeMembers,
  };
  visitBindings(ctx, sourceFile);
  sweepAliases(ctx, sourceFile);
  visitUsageNode(ctx, sourceFile);
  return ctx.usages;
}

// A leaf is used when a usage path overlaps it in either direction:
// `u` prefix of `leaf` covers subtree/dynamic access, and `leaf` prefix
// of `u` covers method calls on the resolved string
// (`messages.x.y.replace(...)`).
export function covers(usage, leaf) {
  return (
    usage === '' ||
    leaf === usage ||
    leaf.startsWith(`${usage}.`) ||
    usage.startsWith(`${leaf}.`)
  );
}

export function debugCoverage(used, leaves, isUsed) {
  for (const leaf of leaves) {
    if (!isUsed(leaf)) continue;
    const covering = [...used].filter((u) => covers(u, leaf));
    if (covering.length > 1 || covering[0] !== leaf) {
      log.debug(`DEBUG ${leaf} <- ${covering.join(', ')}`);
    }
  }
}
