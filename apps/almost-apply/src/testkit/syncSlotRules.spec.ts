// @regression-guard: sync-slot-rules --check fails on stale/missing slot rules and passes after sync, via the --app-root fixture flag.
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SYNC_SCRIPT = path.resolve(
  __dirname,
  '../../scripts/sync-slot-rules.mjs',
);
const CONTRACT = '{"rules":[{"pattern":"a","slot":"s"}]}\n';

function fixtureApp() {
  const dir = mkdtempSync(path.join(tmpdir(), 'slot-rules-'));
  mkdirSync(path.join(dir, 'src', 'fill'), { recursive: true });
  return dir;
}

function writeContract(dir: string) {
  const file = path.join(dir, 'contract.json');
  writeFileSync(file, CONTRACT);
  return file;
}

function runSync(args: string[]) {
  return spawnSync(process.execPath, [SYNC_SCRIPT, ...args], {
    encoding: 'utf8',
  });
}

describe('sync-slot-rules', () => {
  let dir: string;
  let source: string;

  beforeEach(() => {
    dir = fixtureApp();
    source = writeContract(dir);
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const runCheck = () =>
    runSync([`--app-root=${dir}`, `--from=${source}`, '--check']);

  it('fails --check when the committed copy is stale', () => {
    writeFileSync(
      path.join(dir, 'src', 'fill', 'rules.json'),
      '{"rules":[]}\n',
    );
    const result = runCheck();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('stale');
  });

  it('fails --check when the committed copy is missing', () => {
    const result = runCheck();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('missing');
  });

  it('sync writes the contract byte-for-byte and --check then passes', () => {
    const sync = runSync([`--app-root=${dir}`, `--from=${source}`]);
    expect(sync.status).toBe(0);

    const target = path.join(dir, 'src', 'fill', 'rules.json');
    expect(readFileSync(target, 'utf8')).toBe(CONTRACT);

    const check = runSync([`--app-root=${dir}`, `--from=${source}`, '--check']);
    expect(check.status).toBe(0);
    expect(check.stdout).toContain('up to date');
  });

  it('rejects unknown arguments', () => {
    const result = runSync([`--app-root=${dir}`, '--bogus']);
    expect(result.status).not.toBe(0);
  });
});
