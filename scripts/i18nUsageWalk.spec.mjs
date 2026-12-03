// Tests for scripts/i18nUsageWalk.mjs - run with
// `node --test scripts/i18nUsageWalk.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { collectFileUsages, covers } from './i18nUsageWalk.mjs';

function sourceOf(code) {
  return ts.createSourceFile('fixture.ts', code, ts.ScriptTarget.Latest, true);
}

function usagesOf(code) {
  return [...collectFileUsages(sourceOf(code), new Map())].toSorted();
}

test('records dotted access off the messages root', () => {
  assert.deepEqual(usagesOf('const x = messages.common.cancel;'), [
    'common.cancel',
  ]);
});

test('records string-literal element access as a segment', () => {
  assert.deepEqual(usagesOf("const x = messages.common['cancel'];"), [
    'common.cancel',
  ]);
});

test('method calls extend the recorded path', () => {
  assert.deepEqual(usagesOf('const x = messages.common.cancel.trim();'), [
    'common.cancel.trim',
  ]);
});

test('Translation-typed parameters bind to the dictionary root', () => {
  assert.deepEqual(
    usagesOf('function f(messages: Translation) { return messages.nav.home; }'),
    ['nav.home'],
  );
});

test('Translation-indexed parameter types bind to their subtree', () => {
  assert.deepEqual(
    usagesOf("function f(nav: Translation['navigation']) { return nav.home; }"),
    ['navigation.home'],
  );
});

test('aliases resolve member chains through their base path', () => {
  // `messages.jobs` itself is a usage; `t.detail.title` resolves via the alias.
  assert.deepEqual(
    usagesOf('const t = messages.jobs; const y = t.detail.title;'),
    ['jobs', 'jobs.detail.title'],
  );
});

test('destructured dictionary members keep their full path', () => {
  assert.deepEqual(usagesOf('const { cancel } = messages.common;'), ['common']);
});

test('non-dictionary identifiers produce no usages', () => {
  assert.deepEqual(usagesOf('const x = foo.bar.baz;'), []);
});

test('covers matches identical, prefix, and extension paths', () => {
  assert.equal(covers('a.b', 'a.b'), true);
  assert.equal(covers('a.b', 'a.b.c'), true);
  assert.equal(covers('a.b.c', 'a.b'), true);
  assert.equal(covers('a.b', 'a.c'), false);
  assert.equal(covers('', 'anything.at.all'), true);
});
