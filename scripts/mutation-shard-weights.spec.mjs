// @regression-guard: report->weight reduction and CLI merge/write paths stay honest for shard balancing.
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
