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

/** All leaf paths of the locale object literal exported as default. */
function dictionaryLeaves(sourceFile) {
  // `export default en` or `export default defineMessages(en)`.
  let dictName = null;
  ts.forEachChild(sourceFile, function visit(node) {
    if (ts.isExportAssignment(node) && !node.isExportEquals) {
      let expr = unwrap(node.expression);
      if (
        ts.isCallExpression(expr) &&
        ts.isIdentifier(expr.expression) &&
        expr.expression.text === 'defineMessages' &&
        expr.arguments.length === 1 &&
        ts.isIdentifier(expr.arguments[0])
      ) {
        expr = expr.arguments[0];
      }
      if (ts.isIdentifier(expr)) dictName = expr.text;
    }
    ts.forEachChild(node, visit);
  });
  if (dictName === null) {
    console.error('check-i18n-usage: could not locate dictionary export');
    process.exit(2);
  }
  let literal = null;
  ts.forEachChild(sourceFile, function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === dictName &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      literal = node.initializer;
    }
    ts.forEachChild(node, visit);
  });
  if (literal === null) {
    console.error('check-i18n-usage: dictionary object literal not found');
    process.exit(2);
  }
  const leaves = new Set();
  const collect = (obj, prefix) => {
    for (const prop of obj.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      const name = propName(prop.name);
      if (name === null) continue;
      const key = prefix ? `${prefix}.${name}` : name;
      if (ts.isObjectLiteralExpression(prop.initializer)) {
        collect(prop.initializer, key);
      } else {
        leaves.add(key);
      }
    }
  };
  collect(literal, '');
  return leaves;
}

/** Base path ('', 'navigation', 'a.b') a Translation-ish type maps to. */
function translationBase(typeNode) {
  if (!typeNode) return undefined;
  if (ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)) {
    return typeNode.typeName.text === 'Translation' ? '' : undefined;
  }
  if (
    ts.isIndexedAccessTypeNode(typeNode) &&
    ts.isTypeReferenceNode(typeNode.objectType) &&
    ts.isIdentifier(typeNode.objectType.typeName) &&
    typeNode.objectType.typeName.text === 'Translation' &&
    ts.isLiteralTypeNode(typeNode.indexType) &&
    ts.isStringLiteral(typeNode.indexType.literal)
  ) {
    return typeNode.indexType.literal.text;
  }
  return undefined;
}

/** member name -> base for every Translation-typed property in `members`. */
function memberBases(members) {
  const map = new Map();
  for (const member of members ?? []) {
    if (!ts.isPropertySignature(member) && !ts.isPropertyDeclaration(member)) {
      continue;
    }
    const name = propName(member.name);
    const base = name === null ? undefined : translationBase(member.type);
    if (name !== null && base !== undefined) map.set(name, base);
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
function accessPath(node) {
  const segments = [];
  let current = unwrap(node);
  for (;;) {
    if (ts.isPropertyAccessExpression(current)) {
      segments.unshift(current.name.text);
      current = unwrap(current.expression);
      continue;
    }
    if (ts.isElementAccessExpression(current)) {
      const arg = current.argumentExpression
        ? unwrap(current.argumentExpression)
        : undefined;
      if (arg && ts.isStringLiteral(arg)) {
        segments.unshift(arg.text);
        current = unwrap(current.expression);
        continue;
      }
      return accessPath(current.expression);
    }
    break;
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

function isBindingName(node) {
  const parent = node.parent;
  if (!parent) return true;
  return (
    (ts.isVariableDeclaration(parent) && parent.name === node) ||
    (ts.isParameter(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) &&
      (parent.name === node || parent.propertyName === node)) ||
    ts.isImportSpecifier(parent) ||
    ts.isImportClause(parent) ||
    ts.isNamespaceImport(parent) ||
    ts.isExportSpecifier(parent)
  );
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

function isMemberName(node) {
  const parent = node.parent;
  if (!parent) return false;
  return (
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isPropertySignature(parent) && parent.name === node) ||
    (ts.isPropertyDeclaration(parent) && parent.name === node) ||
    (ts.isEnumMember(parent) && parent.name === node) ||
    (ts.isJsxAttribute(parent) && parent.name === node) ||
    ts.isQualifiedName(parent) ||
    ts.isTypeReferenceNode(parent)
  );
}

function collectFileUsages(sourceFile, namedTypeMembers) {
  const aliases = new Map(); // local name -> dictionary base path
  const usages = new Set();

  const addUsage = (base, segments) => {
    usages.add([base, ...segments].filter(Boolean).join('.'));
  };

  const resolveBindingBase = (typeNode, name) => {
    const direct = translationBase(typeNode);
    if (direct !== undefined) return direct;
    const literal = memberBases(
      typeNode && ts.isTypeLiteralNode(typeNode) ? typeNode.members : undefined,
    );
    if (literal.has(name)) return literal.get(name);
    if (
      typeNode &&
      ts.isTypeReferenceNode(typeNode) &&
      ts.isIdentifier(typeNode.typeName)
    ) {
      const members = namedTypeMembers.get(typeNode.typeName.text);
      if (members?.has(name)) return members.get(name);
    }
    return undefined;
  };

  // `const { a, b: c } = <dictionary expr>` or a typed destructured param.
  const bindDestructured = (pattern, typeNode, initializer) => {
    if (!pattern || !ts.isObjectBindingPattern(pattern)) return;
    const init = initializer ? unwrap(initializer) : undefined;
    if (init && isUseTranslationCall(init)) {
      // Only `messages` (and `messages: alias` renames) come from the hook.
      for (const element of pattern.elements) {
        if (!ts.isIdentifier(element.name)) continue;
        const prop = element.propertyName
          ? propName(element.propertyName)
          : ts.isIdentifier(element.name)
            ? element.name.text
            : null;
        if (prop === 'messages') aliases.set(element.name.text, '');
      }
      return;
    }
    let initBase;
    if (init) {
      const { root, segments } = accessPath(init);
      const base = rootBase(root, aliases);
      if (base !== undefined) {
        initBase = [base, ...segments].filter(Boolean).join('.');
      }
    }
    for (const element of pattern.elements) {
      if (ts.isOmittedExpression(element) || !ts.isIdentifier(element.name)) {
        continue;
      }
      const prop = element.propertyName
        ? propName(element.propertyName)
        : element.name.text;
      if (prop === null) continue;
      const base =
        initBase !== undefined
          ? initBase
            ? `${initBase}.${prop}`
            : prop
          : resolveBindingBase(typeNode, prop);
      if (base !== undefined) aliases.set(element.name.text, base);
    }
  };

  const aliasFromInitializer = (name, initializer) => {
    const { root, segments } = accessPath(initializer);
    const base = rootBase(root, aliases);
    if (base === undefined) return false;
    aliases.set(name, [base, ...segments].filter(Boolean).join('.'));
    return true;
  };

  const bindDeclaration = (node) => {
    if (!node.initializer) return;
    if (ts.isObjectBindingPattern(node.name)) {
      bindDestructured(node.name, node.type, node.initializer);
      return;
    }
    if (!ts.isIdentifier(node.name)) return;
    const typed = translationBase(node.type);
    if (typed !== undefined) {
      aliases.set(node.name.text, typed);
      return;
    }
    aliasFromInitializer(node.name.text, node.initializer);
  };

  const visitBindings = (node) => {
    if (ts.isVariableDeclaration(node)) bindDeclaration(node);
    if (ts.isParameter(node)) {
      if (ts.isIdentifier(node.name)) {
        const base = translationBase(node.type);
        if (base !== undefined) aliases.set(node.name.text, base);
      } else {
        bindDestructured(node.name, node.type, node.initializer);
      }
    }
    ts.forEachChild(node, visitBindings);
  };
  visitBindings(sourceFile);

  // Chained aliases (`const u = t.x` after `const t = messages.a`) need
  // extra sweeps; loop until stable (alias depth is tiny in practice).
  for (let round = 0; round < 4; round++) {
    let changed = false;
    const sweep = (node) => {
      if (
        ts.isVariableDeclaration(node) &&
        node.initializer &&
        ts.isIdentifier(node.name) &&
        !aliases.has(node.name.text) &&
        aliasFromInitializer(node.name.text, node.initializer)
      ) {
        changed = true;
      }
      ts.forEachChild(node, sweep);
    };
    sweep(sourceFile);
    if (!changed) break;
  }

  const visitUsages = (node) => {
    if (
      ts.isPropertyAccessExpression(node) ||
      ts.isElementAccessExpression(node)
    ) {
      // Only the outermost link of an access chain records a usage —
      // inner links (`messages.common` inside `messages.common.cancel`)
      // would otherwise mark whole subtrees as used.
      const parent = node.parent;
      const isInnerLink =
        parent &&
        (ts.isPropertyAccessExpression(parent) ||
          ts.isElementAccessExpression(parent)) &&
        parent.expression === node;
      if (!isInnerLink) {
        const target = ts.isElementAccessExpression(node)
          ? node.expression
          : node;
        const { root, segments } = accessPath(target);
        const base = rootBase(root, aliases);
        if (base !== undefined) {
          if (ts.isElementAccessExpression(node)) {
            const arg = node.argumentExpression
              ? unwrap(node.argumentExpression)
              : undefined;
            if (arg && ts.isStringLiteral(arg)) {
              addUsage(base, [...segments, arg.text]);
            } else {
              addUsage(base, segments);
            }
          } else {
            addUsage(base, segments);
          }
        }
      }
    }
    if (
      ts.isIdentifier(node) &&
      !isBindingName(node) &&
      !isMemberName(node) &&
      !isAccessPart(node)
    ) {
      const base = aliases.get(node.text);
      // Bare (non-member) use of a subtree alias means it was passed
      // wholesale — every leaf beneath the base is potentially read.
      // Root aliases ('' base) are ignored: the receiving function's own
      // Translation-typed parameter accounts for the access.
      if (base !== undefined && base !== '') usages.add(base);
    }
    ts.forEachChild(node, visitUsages);
  };
  visitUsages(sourceFile);

  return usages;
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
    for (const leaf of leaves) {
      if (!isUsed(leaf)) continue;
      const covering = [...used].filter((u) => covers(u, leaf));
      if (covering.length > 1 || covering[0] !== leaf) {
        console.log(`DEBUG ${leaf} <- ${covering.join(', ')}`);
      }
    }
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
