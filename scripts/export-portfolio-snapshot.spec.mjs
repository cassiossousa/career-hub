// Tests for scripts/export-portfolio-snapshot.mjs - run with
// `node --test scripts/export-portfolio-snapshot.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertCleanUnicode,
  assertProjectsShape,
  buildSnapshots,
  projectsForLocale,
} from './export-portfolio-snapshot.mjs';

test('accepts clean Portuguese and English text', () => {
  assertCleanUnicode({
    name: 'José da Silva',
    city: 'São Paulo, Brasil',
    adjective: 'dinâmica',
    word: 'Ação e coração',
    bullet: 'Melhorei - métricas - com "aspas"',
    degree: 'Engenheiro de Software Sênior',
  });
});

test('accepts plain ASCII and nested structures', () => {
  assertCleanUnicode({ a: ['x', { b: 'y' }], n: 1, ok: true, none: null });
});

test('rejects UTF-8 read as cp1252 (Ã + continuation char)', () => {
  assert.throws(() => assertCleanUnicode({ name: 'JosÃ©' }), /mojibake/);
});

test('rejects mojibake inside nested arrays and objects', () => {
  assert.throws(
    () => assertCleanUnicode({ doc: { exp: [{ text: 'ConstruÃ­d' }] } }),
    /mojibake.*exp\[0\]\.text/,
  );
});

test('rejects U+FFFD replacement characters', () => {
  assert.throws(() => assertCleanUnicode('Contribu�i'), /mojibake/);
});

test('rejects banned AI-typography (em dash, curly quotes, ellipsis)', () => {
  assert.throws(() => assertCleanUnicode('a — b'), /banned typography U\+2014/);
  assert.throws(() => assertCleanUnicode('say “hi”'), /banned typography/);
  assert.throws(() => assertCleanUnicode('wait…'), /banned typography U\+2026/);
});

test('reports the JSON path of the offending value', () => {
  assert.throws(
    () => assertCleanUnicode({ basics: { fullName: 'JosÃ©' } }),
    /basics\.fullName/,
  );
});

test('assertProjectsShape accepts a locale -> list map', () => {
  assertProjectsShape({ en: [{ slug: 'a' }], 'pt-BR': [] });
  assertProjectsShape({});
});

test('assertProjectsShape rejects non-map values', () => {
  for (const bad of [null, [], 'nope', 5]) {
    assert.throws(() => assertProjectsShape(bad), /not a locale map/);
  }
});

test('assertProjectsShape rejects a locale entry that is not a list', () => {
  assert.throws(
    () => assertProjectsShape({ en: 'nope' }),
    /projects\["en"\] is not a list/,
  );
});

test('projectsForLocale returns the locale list', () => {
  const site = {
    projects: { en: [{ slug: 'en' }], 'pt-BR': [{ slug: 'pt' }] },
  };
  assert.deepEqual(projectsForLocale(site, 'pt-BR'), [{ slug: 'pt' }]);
});

test('projectsForLocale falls back to en then to empty', () => {
  const site = { projects: { en: [{ slug: 'en' }] } };
  assert.deepEqual(projectsForLocale(site, 'pt-BR'), [{ slug: 'en' }]);
  assert.deepEqual(projectsForLocale({}, 'en'), []);
  assert.deepEqual(projectsForLocale({ projects: {} }, 'pt-BR'), []);
});

test('buildSnapshots embeds each locale projects list', () => {
  const doc = { basics: { fullName: 'X' } };
  const project = { slug: 'p' };
  const snapshots = buildSnapshots(
    { documents: { en: doc, 'pt-BR': doc }, projects: { en: [project] } },
    ['en', 'pt-BR'],
  );
  assert.equal(snapshots.length, 2);
  assert.deepEqual(snapshots[0].data.projects, [project]);
  assert.deepEqual(snapshots[1].data.projects, [project]);
  assert.equal(snapshots[0].data.document, doc);
  assert.equal(snapshots[0].data.locale, 'en');
});
