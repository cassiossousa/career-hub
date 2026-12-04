// Tests for scripts/i18nDictLeaves.mjs - run with
// `node --test scripts/i18nDictLeaves.spec.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import {
  dictionaryLeaves,
  isGetDictionaryCall,
  isUseTranslationCall,
  parse,
  propName,
  unwrap,
} from './i18nDictLeaves.mjs';
import { ROOT } from './repo-root.mjs';
import { makeTmpRoot } from './spec-helpers.mjs';

function sourceOf(code) {
  return ts.createSourceFile('fixture.ts', code, ts.ScriptTarget.Latest, true);
}

function firstExpression(code) {
  const sf = sourceOf(`const x = ${code};`);
  let init = null;
  const visit = (node) => {
    if (init === null && ts.isVariableDeclaration(node))
      init = node.initializer;
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return init;
}

test('propName reads identifiers and string literals', () => {
  const sf = sourceOf('const o = { alpha: 1, "beta-gamma": 2 };');
  const obj = firstExpression('o') ?? null;
  void obj;
  const decl = sf.statements[0].declarationList.declarations[0];
  const [alpha, beta] = decl.initializer.properties;
  assert.equal(propName(alpha.name), 'alpha');
  assert.equal(propName(beta.name), 'beta-gamma');
});

test('unwrap strips parens, as, satisfies and non-null wrappers', () => {
  const expr = firstExpression('((foo as Bar)!)');
  assert.equal(ts.isIdentifier(unwrap(expr)) && unwrap(expr).text, 'foo');
});

test('isUseTranslationCall matches only bare useTranslation()', () => {
  assert.equal(isUseTranslationCall(firstExpression('useTranslation()')), true);
  assert.equal(isUseTranslationCall(firstExpression('useTranslation')), false);
  assert.equal(isUseTranslationCall(firstExpression('t()')), false);
});

test('isGetDictionaryCall matches only bare getDictionary()', () => {
  assert.equal(isGetDictionaryCall(firstExpression('getDictionary()')), true);
  assert.equal(isGetDictionaryCall(firstExpression('getDict()')), false);
});

test('dictionaryLeaves collects nested leaf paths from the default export', () => {
  const sf = sourceOf(`
    const en = {
      common: { cancel: 'Cancel', retry: 'Retry' },
      nav: { home: 'Home' },
    };
    export default en;
  `);
  assert.deepEqual([...dictionaryLeaves(sf)].toSorted(), [
    'common.cancel',
    'common.retry',
    'nav.home',
  ]);
});

test('dictionaryLeaves unwraps defineMessages exports', () => {
  const sf = sourceOf(`
    const ptBR = { a: { b: 'B' } };
    export default defineMessages(ptBR);
  `);
  assert.deepEqual([...dictionaryLeaves(sf)], ['a.b']);
});

test('dictionaryLeaves resolves named dictionary exports', () => {
  const sf = sourceOf(`
    export const dictionary = { nav: { home: 'Home' } };
  `);
  assert.deepEqual([...dictionaryLeaves(sf)], ['nav.home']);
});

test('dictionaryLeaves resolves named defineMessages exports', () => {
  const sf = sourceOf(`
    const ptBR = { a: { b: 'B' } };
    export const dictionary = defineMessages(ptBR);
  `);
  assert.deepEqual([...dictionaryLeaves(sf)], ['a.b']);
});

test('dictionaryLeaves follows ...section spreads into sibling files', () => {
  const root = makeTmpRoot('i18n-spread-', {
    'locales/en.ts': `import { core } from './en/core';
export const dictionary = { ...core, local: { only: 'x' } };
`,
    'locales/en/core.ts': `export const core = { nav: { home: 'Home' } };`,
  });
  const sf = parse(path.join(root, 'locales', 'en.ts'));
  assert.deepEqual([...dictionaryLeaves(sf)].toSorted(), [
    'local.only',
    'nav.home',
  ]);
});

test('dictionaryLeaves skips spreads whose import resolves to no file', () => {
  const root = makeTmpRoot('i18n-nofile-', {
    'locales/en.ts': `import { ghost } from './ghost';
export const dictionary = { ...ghost, ok: 'x' };
`,
  });
  const sf = parse(path.join(root, 'locales', 'en.ts'));
  assert.deepEqual([...dictionaryLeaves(sf)], ['ok']);
});

test('dictionaryLeaves skips spreads whose module path is a directory', () => {
  const root = makeTmpRoot('i18n-dirmod-', {
    'locales/en.ts': `import { ghost } from './en/ghost';
export const dictionary = { ...ghost, ok: 'x' };
`,
    'locales/en/ghost.ts/inner.txt': 'a directory, not a module\n',
  });
  const sf = parse(path.join(root, 'locales', 'en.ts'));
  assert.deepEqual([...dictionaryLeaves(sf)], ['ok']);
});

// dictionaryLeaves calls process.exit(2) on a missing dictionary export;
// run it in a child so the spec process survives and V8 coverage still
// attributes the exit path.
test('dictionaryLeaves exits 2 when no dictionary export exists', () => {
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import ts from 'typescript';
import { dictionaryLeaves } from './scripts/i18nDictLeaves.mjs';
const sf = ts.createSourceFile('x.ts', 'export const x = 1;', ts.ScriptTarget.Latest, true);
dictionaryLeaves(sf);`,
    ],
    { cwd: ROOT, encoding: 'utf8' },
  );
  assert.equal(result.status, 2);
  assert.match(result.stderr, /could not locate dictionary export/);
});
