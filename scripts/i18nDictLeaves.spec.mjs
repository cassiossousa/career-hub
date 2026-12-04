// Tests for scripts/i18nDictLeaves.mjs - run with
// `node --test scripts/i18nDictLeaves.spec.mjs`.
import assert from 'node:assert/strict';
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
