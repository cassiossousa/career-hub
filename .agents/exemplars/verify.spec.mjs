// Specs for .agents/exemplars/verify.mjs - run with
// `node --test .agents/exemplars/verify.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { evaluate, run } from './verify.mjs';

// Fixture layout: <tmp>/repo is the registry root (SELF_REPO),
// <tmp>/sib is a sibling checkout one level up from it.
function makeRepo({ exemplars, surfaces = {}, sibFiles = {} } = {}) {
  const base = mkdtempSync(path.join(tmpdir(), 'exemplars-'));
  const root = path.join(base, 'repo');
  const sib = path.join(base, 'sib');
  mkdirSync(path.join(root, '.agents', 'exemplars'), { recursive: true });
  mkdirSync(path.join(root, '.agents', 'context'), { recursive: true });
  mkdirSync(path.join(root, '.agents', 'skills', 'sk'), { recursive: true });
  writeFileSync(
    path.join(root, '.agents', 'exemplars', 'index.json'),
    JSON.stringify({ version: 1, exemplars }),
  );
  writeFileSync(path.join(root, 'AGENTS.md'), surfaces.agents ?? '');
  for (const [rel, content] of Object.entries(surfaces)) {
    if (rel === 'agents') continue;
    const full = path.join(root, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  for (const [rel, content] of Object.entries(sibFiles)) {
    const full = path.join(sib, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content ?? 'x');
  }
  return { root, sib };
}

const GOOD_ENTRY = {
  id: 'job-tracker/save-flow',
  area: 'apps/job-tracker',
  repo: 'career-hub',
  path: 'apps/job-tracker/src/app/saveFlow.ts',
  why: 'Shared save state machine used by four row-editor forms.',
};

function citedSurfaces(id) {
  return {
    agents: `# AGENTS\nsee exemplar \`${id}\``,
    '.agents/context/area.md': `context citing \`${id}\``,
  };
}

test('valid registry: verified exemplar, cited, area counted', () => {
  const { root } = makeRepo({
    exemplars: [GOOD_ENTRY],
    surfaces: citedSurfaces(GOOD_ENTRY.id),
    sibFiles: {},
  });
  // The exemplar target file must exist for 'verified'.
  const target = path.join(
    root,
    'apps/job-tracker/src/app/saveFlow.ts',
  );
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, 'export {};\n');

  const result = evaluate(root);
  assert.equal(result.errors.length, 0);
  assert.equal(result.verified, 1);
  assert.equal(result.orphans, 0);
  assert.equal(result.broken, 0);
  assert.equal(result.areasCovered, 1);
  assert.equal(run(root), 0);
});

test('falsification: broken path fails', () => {
  const { root } = makeRepo({
    exemplars: [GOOD_ENTRY],
    surfaces: citedSurfaces(GOOD_ENTRY.id),
  });
  const result = evaluate(root);
  assert.equal(result.broken, 1);
  assert.equal(run(root), 1);
});

test('falsification: duplicate id fails schema', () => {
  const { root } = makeRepo({
    exemplars: [GOOD_ENTRY, { ...GOOD_ENTRY }],
    surfaces: citedSurfaces(GOOD_ENTRY.id),
  });
  const result = evaluate(root);
  assert.ok(result.errors.some((e) => e.includes('duplicate')));
  assert.equal(run(root), 1);
});

test('falsification: missing/short why fails schema', () => {
  const { root } = makeRepo({
    exemplars: [{ ...GOOD_ENTRY, why: 'short' }],
    surfaces: citedSurfaces(GOOD_ENTRY.id),
  });
  const result = evaluate(root);
  assert.ok(result.errors.some((e) => e.includes('.why')));
  assert.equal(run(root), 1);
});

test('falsification: uncited exemplar is an orphan and fails', () => {
  const { root } = makeRepo({
    exemplars: [GOOD_ENTRY],
    surfaces: { agents: '# AGENTS\nno citations here' },
  });
  const result = evaluate(root);
  assert.equal(result.orphans, 1);
  assert.equal(run(root), 1);
});

test('sibling repo absent: repo-missing, not counted, still passes', () => {
  const { root } = makeRepo({
    exemplars: [
      GOOD_ENTRY,
      {
        id: 'dev-standards/single-use-gate',
        area: 'scripts',
        repo: 'dev-standards',
        path: 'gates/check-single-use-files.mjs',
        why: 'Canonical portable gate mirrored by consumer scripts.',
      },
    ],
    surfaces: {
      agents: `# AGENTS\n\`${GOOD_ENTRY.id}\` and \`dev-standards/single-use-gate\``,
    },
  });
  const target = path.join(root, 'apps/job-tracker/src/app/saveFlow.ts');
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, 'export {};\n');

  const result = evaluate(root);
  assert.equal(result.repoMissing, 1);
  assert.equal(result.verified, 1);
  assert.equal(result.orphans, 0);
  assert.equal(run(root), 0);
});

test('sibling repo present: path resolves under <root>/../<repo>', () => {
  const { root } = makeRepo({
    exemplars: [
      {
        id: 'dev-standards/single-use-gate',
        area: 'scripts',
        repo: 'sib',
        path: 'gates/check-single-use-files.mjs',
        why: 'Canonical portable gate mirrored by consumer scripts.',
      },
    ],
    surfaces: {
      agents: '# AGENTS\n`dev-standards/single-use-gate`',
    },
    sibFiles: { 'gates/check-single-use-files.mjs': 'export {};\n' },
  });
  const result = evaluate(root);
  assert.equal(result.verified, 1);
  assert.equal(result.broken, 0);
  assert.equal(run(root), 0);
});

test('link exemplars are allowed but never counted', () => {
  const { root } = makeRepo({
    exemplars: [
      {
        id: 'oss/react-query-patterns',
        area: 'apps/job-tracker',
        kind: 'link',
        url: 'https://example.com/patterns',
        commit: 'abc123',
        why: 'External reference for data-fetching patterns worth imitating.',
      },
    ],
    surfaces: {},
  });
  const result = evaluate(root);
  assert.equal(result.links, 1);
  assert.equal(result.fileTotal, 0);
  assert.equal(result.orphans, 0);
  assert.equal(run(root), 0);
});

test('falsification: unknown area fails schema', () => {
  const { root } = makeRepo({
    exemplars: [{ ...GOOD_ENTRY, area: 'apps/nope' }],
    surfaces: citedSurfaces(GOOD_ENTRY.id),
  });
  const result = evaluate(root);
  assert.ok(result.errors.some((e) => e.includes('.area')));
  assert.equal(run(root), 1);
});

test('falsification: path traversal rejected', () => {
  const { root } = makeRepo({
    exemplars: [{ ...GOOD_ENTRY, path: '../outside.ts' }],
    surfaces: citedSurfaces(GOOD_ENTRY.id),
  });
  const result = evaluate(root);
  assert.ok(result.errors.some((e) => e.includes('.path')));
  assert.equal(run(root), 1);
});
