// Tests for scripts/i18nAccessPaths.mjs - run with
// `node --test scripts/i18nAccessPaths.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import {
  accessPath,
  memberBases,
  rootBase,
  translationBase,
} from './i18nAccessPaths.mjs';

function sourceOf(code) {
  return ts.createSourceFile('fixture.ts', code, ts.ScriptTarget.Latest, true);
}

// Finds the first node matching `predicate` in the parsed tree.
function findNode(sourceFile, predicate) {
  let found = null;
  const visit = (node) => {
    if (found === null && predicate(node)) found = node;
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function firstExpression(code) {
  const sf = sourceOf(`const x = ${code};`);
  const decl = findNode(sf, ts.isVariableDeclaration);
  return decl.initializer;
}

function firstTypeNode(code) {
  const sf = sourceOf(code);
  const alias = findNode(sf, ts.isTypeAliasDeclaration);
  return alias.type;
}

test('translationBase maps Translation refs to the root', () => {
  assert.equal(translationBase(firstTypeNode('type T = Translation;')), '');
});

test('translationBase maps indexed access to the subtree', () => {
  assert.equal(
    translationBase(firstTypeNode("type T = Translation['navigation'];")),
    'navigation',
  );
});

test('translationBase rejects unrelated types', () => {
  assert.equal(translationBase(firstTypeNode('type T = string;')), undefined);
  assert.equal(translationBase(undefined), undefined);
});

test('accessPath splits a member chain into root + segments', () => {
  const { root, segments } = accessPath(firstExpression('a.b.c'));
  assert.equal(ts.isIdentifier(root) && root.text, 'a');
  assert.deepEqual(segments, ['b', 'c']);
});

test('accessPath folds string-literal element access into segments', () => {
  const { segments } = accessPath(firstExpression("a['b'].c"));
  assert.deepEqual(segments, ['b', 'c']);
});

test('accessPath truncates at dynamic element access', () => {
  const { root, segments } = accessPath(firstExpression('a.b[key].c'));
  assert.equal(ts.isIdentifier(root) && root.text, 'a');
  assert.deepEqual(segments, ['b']);
});

test('rootBase resolves aliased identifiers and the messages root', () => {
  const aliases = new Map([['t', 'jobs']]);
  const expr = firstExpression('t.title');
  const { root } = accessPath(expr);
  assert.equal(rootBase(root, aliases), 'jobs');
  const messagesExpr = firstExpression('messages.x');
  assert.equal(rootBase(accessPath(messagesExpr).root, aliases), '');
  assert.equal(rootBase(firstExpression('other'), aliases), undefined);
});

test('memberBases maps Translation-typed properties to bases', () => {
  const sf = sourceOf(
    "interface X { nav: Translation['navigation']; other: string; }",
  );
  const iface = findNode(sf, ts.isInterfaceDeclaration);
  const bases = memberBases(iface.members);
  assert.equal(bases.get('nav'), 'navigation');
  assert.equal(bases.has('other'), false);
});
