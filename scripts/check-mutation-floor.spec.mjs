// Tests for gates/check-mutation-floor.mjs - run with
// `node --test gates/check-mutation-floor.spec.mjs`. The gate reads a
// Stryker JSON report plus an explicit target list, so fixtures are plain
// objects; run() cases override process.argv and inject a collecting
// logger.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  evaluateFloor,
  normalizePath,
  run,
  scoreMutants,
} from './check-mutation-floor.mjs';

function mutant(status) {
  return { status };
}

function reportOf(entries) {
  return {
    files: Object.fromEntries(
      Object.entries(entries).map(([file, fileStatuses]) => [
        file,
        { mutants: fileStatuses.map(mutant) },
      ]),
    ),
  };
}

function statuses(killed, survived, extra = []) {
  return [
    ...Array.from({ length: killed }, () => 'Killed'),
    ...Array.from({ length: survived }, () => 'Survived'),
    ...extra,
  ];
}

function withArgv(args, fn) {
  const saved = process.argv;
  process.argv = ['node', 'check-mutation-floor.mjs', ...args];
  try {
    return fn();
  } finally {
    process.argv = saved;
  }
}

function collectingLogger() {
  const lines = { info: [], warn: [], error: [] };
  return {
    lines,
    info: (msg) => lines.info.push(msg),
    warn: (msg) => lines.warn.push(msg),
    error: (msg) => lines.error.push(msg),
  };
}

// Writes `report` (object -> JSON, string -> verbatim, undefined -> no
// file) into a tmp dir, runs the gate with --report plus `args`, and
// returns { code, log }.
function runWithReport({ report, args = [], log = collectingLogger() }) {
  const dir = mkdtempSync(path.join(tmpdir(), 'mut-floor-'));
  try {
    let reportPath;
    if (report !== undefined) {
      reportPath = path.join(dir, 'mutation.json');
      writeFileSync(
        reportPath,
        typeof report === 'string' ? report : JSON.stringify(report),
      );
    }
    const code = withArgv(
      ['--report', reportPath ?? path.join(dir, 'absent.json'), ...args],
      () => run({ logStream: log }),
    );
    return { code, log };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('normalizePath strips Windows separators and ./ prefix', () => {
  assert.equal(normalizePath('src\\app\\x.ts'), 'src/app/x.ts');
  assert.equal(normalizePath('./src/x.ts'), 'src/x.ts');
});

test('scoreMutants: Killed and Timeout count, Ignored excluded', () => {
  const { score, killed, total } = scoreMutants([
    mutant('Killed'),
    mutant('Timeout'),
    mutant('Survived'),
    mutant('Ignored'),
  ]);
  assert.equal(killed, 2);
  assert.equal(total, 3);
  assert.equal(score, 200 / 3);
});

test('scoreMutants: empty counted set scores 100', () => {
  assert.equal(scoreMutants([mutant('Ignored')]).score, 100);
  assert.equal(scoreMutants([]).score, 100);
});

test('evaluateFloor: file below floor fails, above passes', () => {
  const report = reportOf({
    'src/good.ts': statuses(9, 1), // 90%
    'src/bad.ts': statuses(5, 5), // 50%
  });
  const results = evaluateFloor({
    report,
    targets: ['src/good.ts', 'src/bad.ts'],
    minScore: 80,
    minMutants: 10,
  });
  assert.equal(results.find((r) => r.target === 'src/good.ts').status, 'pass');
  assert.equal(results.find((r) => r.target === 'src/bad.ts').status, 'fail');
});

test('evaluateFloor: fewer than minMutants counted mutants exempts', () => {
  const report = reportOf({ 'src/tiny.ts': statuses(0, 2) });
  const [result] = evaluateFloor({
    report,
    targets: ['src/tiny.ts'],
    minScore: 80,
    minMutants: 10,
  });
  assert.equal(result.status, 'exempt');
});

test('evaluateFloor: Ignored mutants do not count toward minMutants', () => {
  const report = reportOf({
    'src/all-ignored.ts': statuses(0, 0, Array(20).fill('Ignored')),
  });
  const [result] = evaluateFloor({
    report,
    targets: ['src/all-ignored.ts'],
    minScore: 80,
    minMutants: 10,
  });
  assert.equal(result.status, 'exempt');
});

test('evaluateFloor: target absent from report is skipped', () => {
  const results = evaluateFloor({
    report: reportOf({ 'src/other.ts': statuses(10, 0) }),
    targets: ['src/missing.ts'],
    minScore: 80,
    minMutants: 10,
  });
  assert.equal(results[0].status, 'absent');
});

test('evaluateFloor: range target scores only mutants inside the range', () => {
  const located = (status, startLine, endLine) => ({
    status,
    location: {
      start: { line: startLine, column: 0 },
      end: { line: endLine, column: 5 },
    },
  });
  const report = {
    files: {
      'src/x.ts': {
        mutants: [
          // Inside lines 10-20: 8 killed, 2 survived -> 80% pass.
          ...Array.from({ length: 8 }, () => located('Killed', 11, 12)),
          ...Array.from({ length: 2 }, () => located('Survived', 15, 16)),
          // Outside the range: would drag the file score to 50% if counted.
          ...Array.from({ length: 8 }, () => located('Survived', 40, 41)),
        ],
      },
    },
  };
  const results = evaluateFloor({
    report,
    targets: ['src/x.ts:10:0-20', 'src/x.ts'],
    minScore: 80,
    minMutants: 10,
  });
  const ranged = results.find((r) => r.target === 'src/x.ts:10:0-20');
  const whole = results.find((r) => r.target === 'src/x.ts');
  assert.equal(ranged.status, 'pass');
  assert.equal(ranged.total, 10);
  assert.equal(whole.status, 'fail');
  assert.equal(whole.total, 18);
});

test('evaluateFloor: suffix-matches report keys with a root prefix', () => {
  const report = reportOf({
    '/repo/apps/job-tracker/src/x.ts': statuses(10, 0),
  });
  const [result] = evaluateFloor({
    report,
    targets: ['src/x.ts'],
    minScore: 80,
    minMutants: 10,
  });
  assert.equal(result.status, 'pass');
});

test('run: missing report fails loudly', () => {
  const { code, log } = runWithReport({
    args: ['--targets', 'src/a.ts'],
  });
  assert.equal(code, 1);
  assert.match(log.lines.error.join('\n'), /report not found/);
});

test('run: malformed report JSON fails', () => {
  const { code, log } = runWithReport({
    report: 'not json',
    args: ['--targets', 'src/a.ts'],
  });
  assert.equal(code, 1);
  assert.match(log.lines.error.join('\n'), /cannot parse/);
});

test('run: end-to-end pass and fail against a fixture report', () => {
  const { code, log } = runWithReport({
    report: reportOf({
      'src/good.ts': statuses(10, 0),
      'src/bad.ts': statuses(2, 8),
    }),
    args: [
      '--targets',
      'src/good.ts,src/bad.ts',
      '--min-score',
      '80',
      '--min-mutants',
      '10',
    ],
  });
  assert.equal(code, 1);
  assert.match(log.lines.warn.join('\n'), /src\/bad\.ts: 20\.0%/);
  assert.match(log.lines.error.join('\n'), /FAIL: changed files/);
});

test('run: failures list surviving and uncovered mutant details', () => {
  const report = {
    files: {
      'src/bad.ts': {
        mutants: [
          ...Array.from({ length: 5 }, () => ({ status: 'Killed' })),
          {
            status: 'Survived',
            mutatorName: 'ConditionalExpression',
            replacement: 'true',
            location: { start: { line: 42 } },
          },
          {
            status: 'NoCoverage',
            mutatorName: 'StringLiteral',
            replacement: '""',
            location: { start: { line: 77 } },
          },
          ...Array.from({ length: 3 }, () => ({ status: 'Survived' })),
        ],
      },
    },
  };
  const { code, log } = runWithReport({
    report,
    args: ['--targets', 'src/bad.ts', '--min-mutants', '10'],
  });
  assert.equal(code, 1);
  const warn = log.lines.warn.join('\n');
  assert.match(warn, /src\/bad\.ts: 50\.0%/);
  assert.match(warn, /L42 \[ConditionalExpression\] -> "true"/);
  assert.match(warn, /L77 \[StringLiteral\].*\(no coverage\)/);
});

test('run: usage error without --report or --targets', () => {
  const log = collectingLogger();
  const code = withArgv([], () => run({ logStream: log }));
  assert.equal(code, 1);
  assert.match(log.lines.error.join('\n'), /Usage:/);
});
