import path from 'node:path';
import ts from 'typescript';
import { createLogger } from '../logger.mjs';
import { resolveRootArg } from '../repo-root.mjs';
import { walk } from '../walk.mjs';
import { memberBases } from './access-paths.mjs';
import { dictionaryLeaves, parse } from './dictionary-leaves.mjs';
import { collectFileUsages, covers, debugCoverage } from './usage-walk.mjs';

// Fails when a locale dictionary leaf is never read by application code.
// Locale parity (en vs pt-BR) is already enforced by dictionaries.spec.ts;
// this gate covers the other direction - keys that exist but nothing
// consumes. It parses the TypeScript AST (same approach as check-vocabulary)
// rather than using regex so member access, destructuring, aliases, and
// Translation-typed props all resolve correctly.
//
// Usage model: components pull strings off the `messages` object exposed
// by useTranslation() - `messages.a.b`, `const t = messages.a.b` then
// `t.c`, destructured `const { messages: t } = useTranslation()`, params
// and props typed `Translation` / `Translation['a.b']`, and getDictionary()
// in specs. A leaf counts as used when a resolved access path is a prefix
// of it (intermediate nodes cover dynamic Record<...> indexing).
//
// Implementation lives in i18nDictLeaves / i18nAccessPaths /
// i18nUsageBindings / i18nUsageWalk (240-line module cap).

const log = createLogger('check-translation-usage');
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

/** Named object types (`interface Props { t: Translation }`,
 * `type Props = { t: Translation }`) -> member -> base, shared across
 * the app's files so imported prop types resolve. */
function collectNamedTypeMembers(sourceFiles) {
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
  return namedTypeMembers;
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
  const namedTypeMembers = collectNamedTypeMembers(sourceFiles);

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
    log.error(`\n${app.name}: ${unused.length} unused i18n key(s)`);
    for (const key of unused) log.error(`  ${key}`);
  } else {
    log.info(`${app.name}: all ${leaves.size} keys used`);
  }
}

if (failures > 0) {
  log.error(
    `\ncheck-translation-usage: ${failures} unused i18n key(s) - remove them from both locales and the Translation interface.`,
  );
  process.exit(1);
}
