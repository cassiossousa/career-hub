// Tests for scripts/mutation-shard-weights.mjs - run with
// `node --test scripts/mutation-shard-weights.spec.mjs`.
// Covers report -> weight reduction: coveredBy/spec-file join, static
// mutant exclusion, density meta, and first-wins multi-report merge.
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { extractWeights } from './mutation-shard-weights.mjs';
import { makeTmpRoot, runRepoScript } from './spec-helpers.mjs';

const FILE_A = 'src/a.ts';
const FILE_B = 'src/b.ts';

function mutant(overrides = {}) {
  return {
    id: '1',
    mutatorName: 'BooleanLiteral',
    replacement: 'true',
    status: 'Killed',
    static: false,
    coveredBy: [],
    location: { start: { line: 1, column: 0 } },
    ...overrides,
  };
}

function sourceEntry(mutants, lines = 10) {
  return {
    language: 'typescript',
    source: Array.from({ length: lines }, () => 'x').join('\n'),
    mutants,
  };
}

function reportWith(files, testFiles = {}) {
  return { files, testFiles };
}

test('weight = mutants + covering spec test runs per mutant', () => {
  const report = reportWith(
    {
      [FILE_A]: sourceEntry([
        mutant({ coveredBy: ['0', '1'] }), // both in spec-a
        mutant({ coveredBy: ['2'] }), // spec-b
        mutant({ coveredBy: [] }), // uncovered -> overhead only
      ]),
    },
    {
      'src/a.spec.ts': { tests: [{ id: '0' }, { id: '1' }] },
      'src/b.spec.ts': { tests: [{ id: '2' }] },
    },
  );
  const { files } = extractWeights(report);
  // 3 mutants + (2 + 1 + 0) covering spec tests = 6
  assert.equal(files[FILE_A], 6);
});

test('larger covering specs cost more than smaller ones', () => {
  // Same mutant count and same spec-file count, but spec-big has 9 tests
  // vs spec-small's 1 - the weight must follow test count, not file count.
  const report = reportWith(
    {
      [FILE_A]: sourceEntry([mutant({ coveredBy: ['s0'] })]),
      [FILE_B]: sourceEntry([mutant({ coveredBy: ['b0'] })]),
    },
    {
      'src/small.spec.ts': { tests: [{ id: 's0' }] },
      'src/big.spec.ts': {
        tests: Array.from({ length: 9 }, (_, i) => ({ id: `b${i}` })),
      },
    },
  );
  const { files } = extractWeights(report);
  assert.equal(files[FILE_A], 2); // 1 mutant + 1 covering test
  assert.equal(files[FILE_B], 10); // 1 mutant + 9 covering tests
});

test('static mutants are excluded from weight and density stats', () => {
  const report = reportWith(
    {
      [FILE_A]: sourceEntry([
        mutant({ static: true, coveredBy: ['0'] }),
        mutant({ coveredBy: ['0'] }),
      ]),
    },
    { 'src/a.spec.ts': { tests: [{ id: '0' }] } },
  );
  const { files } = extractWeights(report);
  assert.equal(files[FILE_A], 2); // 1 mutant + 1 covering file
});

test('spec/test/d.ts files and empty-mutant files get no weight entry', () => {
  const report = reportWith({
    'src/a.spec.ts': { mutants: [mutant()] },
    'src/b.test.tsx': { mutants: [mutant()] },
    'src/c.d.ts': { mutants: [mutant()] },
    'src/d.ts': { mutants: [] },
    'src/e.ts': { mutants: [mutant()] },
  });
  const { files } = extractWeights(report);
  assert.deepEqual(Object.keys(files), ['src/e.ts']);
});

test('measured mutant durations replace the proxy weight', () => {
  const report = reportWith(
    {
      // duration present -> real measured cost wins over cover-test proxy.
      [FILE_A]: sourceEntry([
        mutant({ coveredBy: ['0', '1', '2', '3'], duration: 60_000 }),
        mutant({ coveredBy: [], duration: 5_000 }),
      ]),
      // no duration -> proxy fallback (1 mutant + spec's 5 tests).
      [FILE_B]: sourceEntry([mutant({ coveredBy: ['4'] })]),
    },
    {
      's1.spec.ts': {
        tests: [
          { id: '0' },
          { id: '1' },
          { id: '2' },
          { id: '3' },
          { id: '4' },
        ],
      },
    },
  );
  const { files, meta } = extractWeights(report);
  assert.equal(files[FILE_A], 65_000);
  assert.equal(files[FILE_B], 6);
  // weightPerLine feeds the LOC fallback for unreported files: A is
  // 65000/10, B is 6/10 -> median of the pair.
  assert.equal(meta.weightPerLine, (0.6 + 6500) / 2);
});

test('meta carries median density ratios for LOC fallback', () => {
  // A: 20 LOC, 4 mutants, 10 cover-test runs -> 0.2 mutants/LOC, 2.5 tests.
  // B: 10 LOC, 1 mutant, 1 cover test -> 0.1, 1. Medians of pairs are midpoints.
  const report = reportWith(
    {
      [FILE_A]: sourceEntry(
        [
          mutant({ coveredBy: ['0', '1', '2', '3'] }),
          mutant({ coveredBy: ['0', '1', '2', '3'] }),
          mutant({ coveredBy: ['0', '1'] }),
          mutant({ coveredBy: [] }),
        ],
        20,
      ),
      [FILE_B]: sourceEntry([mutant({ coveredBy: ['4'] })], 10),
    },
    {
      's1.spec.ts': { tests: [{ id: '0' }, { id: '1' }] },
      's2.spec.ts': { tests: [{ id: '2' }, { id: '3' }] },
      's3.spec.ts': { tests: [{ id: '4' }] },
    },
  );
  const { meta, files } = extractWeights(report);
  assert.equal(meta.mutantsPerLine, 0.15);
  assert.equal(meta.coverTestsPerMutant, 1.75);
  // weightPerLine: A 14/20=0.7, B 2/10=0.2 -> median 0.45.
  assert.equal(meta.weightPerLine, 0.45);
  // A weight: 4 mutants + (4 + 4 + 2 + 0) covering spec tests = 14.
  assert.equal(files[FILE_A], 14);
  assert.equal(files[FILE_B], 2);
});

test('earlier reports win per file across a report list', () => {
  const first = reportWith({
    [FILE_A]: { mutants: [mutant()] },
  });
  const second = reportWith({
    [FILE_A]: { mutants: [mutant(), mutant(), mutant()] },
    [FILE_B]: { mutants: [mutant()] },
  });
  const { files } = extractWeights([first, second]);
  assert.equal(files[FILE_A], 1); // first report's entry kept
  assert.equal(files[FILE_B], 1); // second report fills the gap
});

test('unresolvable coveredBy ids still count the mutant overhead', () => {
  const report = reportWith({
    [FILE_A]: { mutants: [mutant({ coveredBy: ['999'] })] },
  });
  const { files } = extractWeights(report);
  assert.equal(files[FILE_A], 1);
});

// --- mutation ranges: heavy files split into safe sub-file parts ---

// Mutant locations in reports are 0-indexed; emitted parts use 1-indexed
// lines and 0-indexed columns for `--mutate file:sL:sC-eL:eC`.
function locatedMutant(startLine, endLine, coveredBy = []) {
  return mutant({
    coveredBy,
    location: {
      start: { line: startLine, column: 0 },
      end: { line: endLine, column: 10 },
    },
  });
}

// One spec file whose test count inflates every mutant's cover cost, plus a
// measured duration so the file clears the ms-scale split threshold.
function heavyReport(mutants, loc) {
  const coverIds = Array.from({ length: 400 }, (_, i) => `t${i}`);
  for (const m of mutants) {
    m.coveredBy = coverIds;
    m.duration = 50_000;
  }
  return reportWith(
    { [FILE_A]: sourceEntry(mutants, loc) },
    { 'src/big.spec.ts': { tests: coverIds.map((id) => ({ id })) } },
  );
}

function posLess(a, b) {
  return a.line < b.line || (a.line === b.line && a.col < b.col);
}

const reportPos = (p) => ({
  line: p.line,
  col: p.column ?? 0,
});

// A mutant is only mutated when fully inside one range, so a cut C is
// safe iff no mutant satisfies start < C < end.
function mutantsSplitByCut(mutants, cut) {
  return mutants.filter((m) => {
    const s = reportPos(m.location.start);
    const e = reportPos(m.location.end);
    return posLess(s, cut) && posLess(cut, e);
  });
}

function assertSafeBoundaries(mutants, parts) {
  // Emitted lines are 1-indexed -> convert back to the report's 0-indexed.
  for (const [i, part] of parts.entries()) {
    if (i === parts.length - 1) break;
    const cut = { line: part.endLine - 1, col: part.endCol };
    assert.deepEqual(
      mutantsSplitByCut(mutants, cut),
      [],
      `cut ${part.endLine}:${part.endCol} splits a mutant`,
    );
  }
}

test('files above the split threshold emit tiling ranges summing to file weight', () => {
  const LOC = 200;
  // 30 mutants x 50s measured duration -> weight 1.5M ms.
  const mutants = Array.from({ length: 30 }, (_, i) =>
    locatedMutant(i * 6, i * 6),
  );
  const { files, ranges } = extractWeights(heavyReport(mutants, LOC));
  const entry = ranges[FILE_A];
  assert.ok(entry, 'expected ranges entry for heavy file');
  assert.equal(entry.lines, LOC);
  assert.match(entry.hash, /^[0-9a-f]{40}$/);
  assert.ok(entry.parts.length >= 2);
  const { parts } = entry;
  assert.deepEqual(
    { line: parts[0].startLine, col: parts[0].startCol },
    { line: 1, col: 0 },
  );
  assert.equal(parts.at(-1).endCol, null);
  assert.equal(parts.at(-1).endLine, LOC);
  for (const [i, p] of parts.entries()) {
    if (i > 0) {
      const prev = parts[i - 1];
      assert.equal(p.startLine, prev.endLine);
      assert.equal(p.startCol, prev.endCol);
    }
    assert.ok(p.weight >= 1);
  }
  const partSum = parts.reduce((s, p) => s + p.weight, 0);
  assert.equal(partSum, files[FILE_A]);
  assertSafeBoundaries(mutants, parts);
});

test('range cuts avoid mutant spans even when the ideal split crosses one', () => {
  const LOC = 200;
  const mutants = [];
  // Weight concentrated so an equal-weight cut lands mid-file, plus a
  // mutant spanning that region - a naive halving would drop it.
  for (let i = 0; i < 15; i += 1) {
    mutants.push(locatedMutant(i * 4, i * 4)); // lines ~1..57
  }
  mutants.push(locatedMutant(88, 118)); // spans the middle (0-indexed)
  for (let i = 16; i < 30; i += 1) {
    mutants.push(locatedMutant(i * 4, i * 4));
  }
  const { ranges } = extractWeights(heavyReport(mutants, LOC));
  const parts = ranges[FILE_A]?.parts;
  assert.ok(parts && parts.length >= 2, 'expected the file to be split');
  assertSafeBoundaries(mutants, parts);
});

test('files below the split threshold get no ranges entry', () => {
  const { files, ranges } = extractWeights(
    reportWith(
      { [FILE_A]: sourceEntry([mutant({ coveredBy: ['0'] })], 10) },
      { 'src/a.spec.ts': { tests: [{ id: '0' }] } },
    ),
  );
  assert.ok(files[FILE_A] > 0);
  assert.equal(ranges[FILE_A], undefined);
});

test('mutants without locations still count toward the first part weight', () => {
  const LOC = 200;
  const mutants = [mutant({ coveredBy: [] })]; // no location field at all
  for (let i = 0; i < 29; i += 1) {
    mutants.push(locatedMutant(i * 6, i * 6));
  }
  const { files, ranges } = extractWeights(heavyReport(mutants, LOC));
  const parts = ranges[FILE_A]?.parts;
  assert.ok(parts, 'expected ranges for the heavy file');
  assert.equal(
    parts.reduce((s, p) => s + p.weight, 0),
    files[FILE_A],
  );
});

// --- CLI coverage: run/resolveReports/persistEntry via spawned process ---

const SCRIPT = 'scripts/mutation-shard-weights.mjs';
const WORKSPACE = 'apps/almost-apply';
const OUT_NAME = 'weights.json';
const REPORT_NAME = 'report.json';

function almostApplyReport(mutants = [mutant()], file = 'src/api/client.ts') {
  return JSON.stringify(reportWith({ [file]: sourceEntry(mutants) }));
}

function cliFixture(files) {
  const root = makeTmpRoot('mutation-weights-cli-', files);
  return {
    root,
    out: path.join(root, OUT_NAME),
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

// Builds `node mutation-shard-weights.mjs <workspace> --report r1 ... <extra>`.
function cliRun(fixture, reports, extra = []) {
  const args = [WORKSPACE];
  for (const rel of reports) {
    args.push('--report', path.join(fixture.root, rel));
  }
  return runRepoScript(SCRIPT, [...args, ...extra]);
}

// Runs the CLI against a temp fixture and always cleans up. `extra` receives
// the fixture so callers can reference fixture.out in flag values.
function cliScenario(
  files,
  reports,
  extra = (f) => ['--write', '--out', f.out],
) {
  const fixture = cliFixture(files);
  try {
    const result = cliRun(fixture, reports, extra(fixture));
    let written;
    try {
      written = JSON.parse(readFileSync(fixture.out, 'utf8'));
    } catch {
      written = undefined;
    }
    return { result, out: fixture.out, written };
  } finally {
    fixture.cleanup();
  }
}

test('CLI: unknown workspace fails with usage', () => {
  const result = runRepoScript(SCRIPT, ['apps/nope']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Known workspaces:/);
});

test('CLI: no --write prints the hint and writes nothing', () => {
  const { result, out } = cliScenario(
    { [REPORT_NAME]: almostApplyReport() },
    [REPORT_NAME],
    (f) => ['--out', f.out],
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout + result.stderr, /Pass --write/);
  assert.throws(() => readFileSync(out));
});

test('CLI: --write --out merges into the given weights file', () => {
  const existing = JSON.stringify({
    'apps/job-tracker': { files: { 'src/x.ts': 7 }, meta: {} },
  });
  const { result, written } = cliScenario(
    {
      [REPORT_NAME]: almostApplyReport(),
      [OUT_NAME]: existing,
    },
    [REPORT_NAME],
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(written['apps/job-tracker'].files['src/x.ts'], 7);
  assert.ok(written[WORKSPACE].files['src/api/client.ts'] > 0);
});

test('CLI: repeatable --report merges reports, first wins per file', () => {
  const { result, written } = cliScenario(
    {
      'r1.json': almostApplyReport([mutant()], 'src/api/a.ts'),
      'r2.json': almostApplyReport(
        [mutant(), mutant(), mutant()],
        'src/api/a.ts',
      ),
    },
    ['r1.json', 'r2.json'],
  );
  assert.equal(result.status, 0, result.stderr);
  // r1's single-mutant entry wins over r2's triple.
  assert.equal(written[WORKSPACE].files['src/api/a.ts'], 1);
});

test('CLI: report with no in-scope mutants warns and writes nothing', () => {
  const { result, out } = cliScenario(
    {
      [REPORT_NAME]: JSON.stringify(
        reportWith({ 'src/ui/button.tsx': sourceEntry([mutant()]) }),
      ),
    },
    [REPORT_NAME],
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout + result.stderr, /no in-scope mutants/);
  assert.throws(() => readFileSync(out));
});

test('CLI: missing report exits nonzero with guidance', () => {
  const result = runRepoScript(SCRIPT, [
    WORKSPACE,
    '--report',
    '/nonexistent/report.json',
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /No Stryker report found/);
});
