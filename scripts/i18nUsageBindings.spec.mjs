// Tests for scripts/i18nUsageBindings.mjs - run with
// `node --test scripts/i18nUsageBindings.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { sweepAliases, visitBindings } from './i18nUsageBindings.mjs';

function sourceOf(code) {
  return ts.createSourceFile('fixture.ts', code, ts.ScriptTarget.Latest, true);
}

function aliasesOf(code) {
  const ctx = {
    aliases: new Map(),
    usages: new Set(),
    namedTypeMembers: new Map(),
  };
  const sourceFile = sourceOf(code);
  visitBindings(ctx, sourceFile);
  sweepAliases(ctx, sourceFile);
  return ctx.aliases;
}

test('useTranslation destructure binds messages to the dictionary root', () => {
  const aliases = aliasesOf('const { messages } = useTranslation();');
  assert.equal(aliases.get('messages'), '');
});

test('useTranslation rename binds the alias to the root', () => {
  const aliases = aliasesOf('const { messages: m } = useTranslation();');
  assert.equal(aliases.get('m'), '');
});

test('other hook destructured props are not dictionary aliases', () => {
  const aliases = aliasesOf('const { locale, messages } = useTranslation();');
  assert.equal(aliases.has('locale'), false);
  assert.equal(aliases.get('messages'), '');
});

test('destructuring a member path prefixes each prop', () => {
  const aliases = aliasesOf('const { cancel, retry } = messages.common;');
  assert.equal(aliases.get('cancel'), 'common.cancel');
  assert.equal(aliases.get('retry'), 'common.retry');
});

test('Translation-typed declarations bind to the root', () => {
  const aliases = aliasesOf('const t: Translation = messages;');
  assert.equal(aliases.get('t'), '');
});

test('Translation-indexed types bind to their subtree', () => {
  const aliases = aliasesOf("const nav: Translation['navigation'] = x;");
  assert.equal(aliases.get('nav'), 'navigation');
});

test('identifier aliases track member access on the initializer', () => {
  const aliases = aliasesOf('const jobs = messages.jobs;');
  assert.equal(aliases.get('jobs'), 'jobs');
});

test('chained aliases resolve across sweep rounds', () => {
  // `deep` is declared before its dependency `mid`, so the first binding
  // pass cannot resolve it - sweepAliases must pick it up.
  const aliases = aliasesOf(
    'const deep = mid.extra; const mid = base.jobs; const base = messages;',
  );
  assert.equal(aliases.get('base'), '');
  assert.equal(aliases.get('mid'), 'jobs');
  assert.equal(aliases.get('deep'), 'jobs.extra');
});

test('destructured parameters with indexed types bind conservatively', () => {
  const aliases = aliasesOf(
    "function f({ home }: Translation['navigation']) { return home; }",
  );
  assert.equal(aliases.get('home'), 'navigation');
});

test('plain identifiers without dictionary provenance stay unbound', () => {
  const aliases = aliasesOf('const x = compute(); const y = x.field;');
  assert.equal(aliases.size, 0);
});
