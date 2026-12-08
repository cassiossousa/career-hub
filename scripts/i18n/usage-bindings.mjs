import ts from 'typescript';
import {
  accessPath,
  memberBases,
  rootBase,
  translationBase,
} from './access-paths.mjs';
import {
  isUseTranslationCall,
  propName,
  unwrap,
} from './dictionary-leaves.mjs';

// Binding/alias resolution for check-translation-usage.mjs: maps local names
// (destructures, Translation-typed params, chained aliases) to dictionary
// base paths in ctx.aliases.

function namedTypeBase(ctx, typeNode, name) {
  if (
    !typeNode ||
    !ts.isTypeReferenceNode(typeNode) ||
    !ts.isIdentifier(typeNode.typeName)
  ) {
    return undefined;
  }
  const members = ctx.namedTypeMembers.get(typeNode.typeName.text);
  return members?.get(name);
}

function resolveBindingBase(ctx, typeNode, name) {
  const direct = translationBase(typeNode);
  if (direct !== undefined) return direct;
  const literal = memberBases(
    typeNode && ts.isTypeLiteralNode(typeNode) ? typeNode.members : undefined,
  );
  if (literal.has(name)) return literal.get(name);
  return namedTypeBase(ctx, typeNode, name);
}

function destructuredPropName(element) {
  if (element.propertyName) return propName(element.propertyName);
  return ts.isIdentifier(element.name) ? element.name.text : null;
}

function bindHookDestructure(ctx, pattern) {
  // Only `messages` (and `messages: alias` renames) come from the hook.
  for (const element of pattern.elements) {
    if (!ts.isIdentifier(element.name)) continue;
    if (destructuredPropName(element) === 'messages') {
      ctx.aliases.set(element.name.text, '');
    }
  }
}

function initBaseFor(ctx, init) {
  if (!init) return undefined;
  const { root, segments } = accessPath(init);
  const base = rootBase(root, ctx.aliases);
  if (base === undefined) return undefined;
  return [base, ...segments].filter(Boolean).join('.');
}

function joinInitBase(initBase, prop) {
  return initBase ? `${initBase}.${prop}` : prop;
}

function bindDestructuredElement(ctx, element, initBase, typeNode) {
  if (ts.isOmittedExpression(element) || !ts.isIdentifier(element.name)) {
    return;
  }
  const prop = destructuredPropName(element);
  if (prop === null) return;
  const base =
    initBase !== undefined
      ? joinInitBase(initBase, prop)
      : resolveBindingBase(ctx, typeNode, prop);
  if (base !== undefined) ctx.aliases.set(element.name.text, base);
}

function bindGeneralDestructure(ctx, pattern, typeNode, initBase) {
  for (const element of pattern.elements) {
    bindDestructuredElement(ctx, element, initBase, typeNode);
  }
}

// `const { a, b: c } = <dictionary expr>` or a typed destructured param.
function bindDestructured(ctx, pattern, typeNode, initializer) {
  if (!pattern || !ts.isObjectBindingPattern(pattern)) return;
  const init = initializer ? unwrap(initializer) : undefined;
  if (init && isUseTranslationCall(init)) {
    bindHookDestructure(ctx, pattern);
    return;
  }
  bindGeneralDestructure(ctx, pattern, typeNode, initBaseFor(ctx, init));
}

function aliasFromInitializer(ctx, name, initializer) {
  const { root, segments } = accessPath(initializer);
  const base = rootBase(root, ctx.aliases);
  if (base === undefined) return false;
  ctx.aliases.set(name, [base, ...segments].filter(Boolean).join('.'));
  return true;
}

function bindDeclaration(ctx, node) {
  if (!node.initializer) return;
  if (ts.isObjectBindingPattern(node.name)) {
    bindDestructured(ctx, node.name, node.type, node.initializer);
    return;
  }
  if (!ts.isIdentifier(node.name)) return;
  const typed = translationBase(node.type);
  if (typed !== undefined) {
    ctx.aliases.set(node.name.text, typed);
    return;
  }
  aliasFromInitializer(ctx, node.name.text, node.initializer);
}

function bindParameter(ctx, node) {
  if (ts.isIdentifier(node.name)) {
    const base = translationBase(node.type);
    if (base !== undefined) ctx.aliases.set(node.name.text, base);
    return;
  }
  bindDestructured(ctx, node.name, node.type, node.initializer);
}

export function visitBindings(ctx, node) {
  if (ts.isVariableDeclaration(node)) bindDeclaration(ctx, node);
  if (ts.isParameter(node)) bindParameter(ctx, node);
  ts.forEachChild(node, (child) => visitBindings(ctx, child));
}

// Chained aliases (`const u = t.x` after `const t = messages.a`) need
// extra sweeps; loop until stable (alias depth is tiny in practice).
function isNewAliasCandidate(ctx, node) {
  if (!ts.isVariableDeclaration(node) || !node.initializer) return false;
  return (
    ts.isIdentifier(node.name) &&
    !ctx.aliases.has(node.name.text) &&
    aliasFromInitializer(ctx, node.name.text, node.initializer)
  );
}

export function sweepAliases(ctx, sourceFile) {
  for (let round = 0; round < 4; round++) {
    let changed = false;
    const sweep = (node) => {
      if (isNewAliasCandidate(ctx, node)) changed = true;
      ts.forEachChild(node, sweep);
    };
    sweep(sourceFile);
    if (!changed) return;
  }
}
