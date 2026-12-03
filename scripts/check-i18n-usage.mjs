import { readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { resolveRootArg } from './repo-root.mjs';
import { walk } from './walk.mjs';

// Fails when a locale dictionary leaf is never read by application code.
// Locale parity (en vs pt-BR) is already enforced by dictionaries.spec.ts;
// this gate covers the other direction — keys that exist but nothing
// consumes. It parses the TypeScript AST (same approach as check-vocab)
// rather than using regex so member access, destructuring, aliases, and
// Translation-typed props all resolve correctly.
//
// Usage model: components pull strings off the `messages` object exposed
// by useTranslation() — `messages.a.b`, `const t = messages.a.b` then
// `t.c`, destructured `const { messages: t } = useTranslation()`, params
// and props typed `Translation` / `Translation['a.b']`, and getDictionary()
// in specs. A leaf counts as used when a resolved access path is a prefix
// of it (intermediate nodes cover dynamic Record<...> indexing).

const ROOT = resolveRootArg();
const APPS = [
  {
    name: 'job-tracker',
    src: 'apps/job-tracker/src',
    dictionary: 'apps/job-tracker/src/i18n/locales/en.ts',
  },
  {
    name: 'professional-portfolio',
    src: 'apps/professional-portfolio/src',
    dictionary: 'apps/professional-portfolio/src/i18n/locales/en.ts',
  },
];

const isSourceFile = (file) => /\.tsx?$/.test(file) && !file.endsWith('.d.ts');
// Dictionary definitions and the Translation interface declare keys; they
// never consume them. Generated API types are upstream-owned.
const isExcluded = (file) =>
  /[/\\]i18n[/\\]locales[/\\]/.test(file) ||
  /[/\\]types[/\\]i18n\.ts$/.test(file) ||
  /[/\\]services[/\\]api[/\\]generated[/\\]/.test(file);

function parse(file) {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
}

function propName(node) {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return null;
}

function unwrap(node) {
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

function isUseTranslationCall(node) {
  const inner = unwrap(node);
  return (
    ts.isCallExpression(inner) &&
    ts.isIdentifier(inner.expression) &&
    inner.expression.text === 'useTranslation'
  );
}

function isGetDictionaryCall(node) {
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

function dictionaryLeaves(sourceFile) {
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
function translationBase(typeNode) {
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
function memberBases(members) {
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
 * access (`a.b[c].d`) truncates the chain at the dynamic boundary — the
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

function accessPath(node) {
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
function rootBase(node, aliases) {
  const inner = unwrap(node);
  if (ts.isIdentifier(inner)) {
    if (inner.text === 'messages') return '';
    return aliases.get(inner.text);
  }
  if (isGetDictionaryCall(inner)) return '';
  return undefined;
}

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
// PropertyAccess/ElementAccess visit — the bare-identifier pass must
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

function namedTypeBase(ctx, typeNode, name) {
  if (
    !typeNode ||
    !ts.isTypeReferenceNode(typeNode) ||
    !ts.isIdentifier(typeNode.typeName)
  ) {
    return undefined;
  }
  const members = ctx.namedTypeMembers.get(typeNode.typeName.text);
  if (members && members.has(name)) return members.get(name);
  return undefined;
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

function visitBindings(ctx, node) {
  if (ts.isVariableDeclaration(node)) bindDeclaration(ctx, node);
  if (ts.isParameter(node)) bindParameter(ctx, node);
  ts.forEachChild(node, (child) => visitBindings(ctx, child));
}

// Chained aliases (`const u = t.x` after `const t = messages.a`) need
// extra sweeps; loop until stable (alias depth is tiny in practice).
function isNewAliasCandidate(ctx, node) {
  return (
    ts.isVariableDeclaration(node) &&
    node.initializer &&
    ts.isIdentifier(node.name) &&
    !ctx.aliases.has(node.name.text) &&
    aliasFromInitializer(ctx, node.name.text, node.initializer)
  );
}

function sweepAliases(ctx, sourceFile) {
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
  // Only the outermost link of an access chain records a usage —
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
  // wholesale — every leaf beneath the base is potentially read.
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

function collectFileUsages(sourceFile, namedTypeMembers) {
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
function covers(usage, leaf) {
  return (
    usage === '' ||
    leaf === usage ||
    leaf.startsWith(`${usage}.`) ||
    usage.startsWith(`${leaf}.`)
  );
}

function debugCoverage(used, leaves, isUsed) {
  for (const leaf of leaves) {
    if (!isUsed(leaf)) continue;
    const covering = [...used].filter((u) => covers(u, leaf));
    if (covering.length > 1 || covering[0] !== leaf) {
      console.log(`DEBUG ${leaf} <- ${covering.join(', ')}`);
    }
  }
}

let failures = 0;
for (const app of APPS) {
  const srcDir = path.join(ROOT, app.src);
  const dictFile = path.join(ROOT, app.dictionary);
  const leaves = dictionaryLeaves(parse(dictFile));
  const files = [...walk(srcDir, isSourceFile)].filter(
    (file) => !isExcluded(file),
  );
  const sourceFiles = files.map((file) => ({
    file,
    ast: parse(file),
  }));

  // Named object types (`interface Props { t: Translation }`,
  // `type Props = { t: Translation }`) -> member -> base, shared across
  // the app's files so imported prop types resolve.
  const namedTypeMembers = new Map();
  for (const { ast } of sourceFiles) {
    const collect = (node) => {
      if (ts.isInterfaceDeclaration(node)) {
        const members = memberBases(node.members);
        if (members.size > 0) namedTypeMembers.set(node.name.text, members);
      } else if (
        ts.isTypeAliasDeclaration(node) &&
        ts.isTypeLiteralNode(node.type)
      ) {
        const members = memberBases(node.type.members);
        if (members.size > 0) namedTypeMembers.set(node.name.text, members);
      }
      ts.forEachChild(node, collect);
    };
    collect(ast);
  }

  const used = new Set();
  for (const { ast, file } of sourceFiles) {
    const fileUsages = collectFileUsages(ast, namedTypeMembers);
    if (process.env.I18N_DEBUG && fileUsages.has('common')) {
      console.log(`DEBUG 'common' usage from ${file}`);
    }
    for (const usage of fileUsages) {
      used.add(usage);
    }
  }
  const isUsed = (leaf) => [...used].some((u) => covers(u, leaf));
  if (process.env.I18N_DEBUG) {
    debugCoverage(used, leaves, isUsed);
  }
  const unused = [...leaves].filter((leaf) => !isUsed(leaf)).toSorted();
  if (unused.length > 0) {
    failures += unused.length;
    console.error(`\n${app.name}: ${unused.length} unused i18n key(s)`);
    for (const key of unused) console.error(`  ${key}`);
  } else {
    console.log(`${app.name}: all ${leaves.size} keys used`);
  }
}

if (failures > 0) {
  console.error(
    `\ncheck-i18n-usage: ${failures} unused i18n key(s) — remove them from both locales and the Translation interface.`,
  );
  process.exit(1);
}
