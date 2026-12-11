// @regression-guard: check-visual-baseline-drift fails on uncommitted visual-surface changes, passes when baselines are fresh, and honors the no-visual-change commit-marker escape hatch.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const gateScript = path.resolve(__dirname, 'check-visual-baseline-drift.mjs');

const THEME = 'apps/professional-portfolio/src/app/theme.ts';
const SNAPSHOT =
  'apps/professional-portfolio/e2e/visual.spec.ts-snapshots/home-win32.png';

function git(dir: string, args: string[]) {
  execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
}

function commitAll(dir: string, message: string) {
  git(dir, ['add', '-A']);
  git(dir, [
    '-c',
    'user.email=gate@example.com',
    '-c',
    'user.name=gate',
    'commit',
    '--allow-empty',
    '-qm',
    message,
  ]);
}

// Builds a fixture repo whose HEAD sits one commit ahead of a synthetic
// refs/remotes/origin/main - the exact ref the gate diffs against in CI.
function withRepo(
  files: Record<string, string>,
  headFiles: Record<string, string>,
  message: string,
  fn: (dir: string) => void,
) {
  const dir = mkdtempSync(path.join(tmpdir(), 'visual-baseline-drift-'));
  const writeFiles = (entries: Record<string, string>) => {
    for (const [name, content] of Object.entries(entries)) {
      const file = path.join(dir, name);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
  };
  try {
    git(dir, ['init', '-q', '-b', 'main']);
    writeFiles(files);
    commitAll(dir, 'base');
    git(dir, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
    writeFiles(headFiles);
    commitAll(dir, message);
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function runGate(dir: string) {
  return spawnSync(process.execPath, [gateScript], {
    cwd: dir,
    encoding: 'utf8',
  });
}

describe('check-visual-baseline-drift', () => {
  it('fails when render-affecting source changes without baseline updates', () => {
    withRepo(
      { [THEME]: 'export const theme = {};\n' },
      { [THEME]: 'export const theme = { spacing: 8 };\n' },
      'change theme',
      (dir) => {
        const result = runGate(dir);
        expect(result.status).toBe(1);
        expect(result.stderr).toContain(THEME);
      },
    );
  });

  it('passes when the PR updates committed baselines alongside', () => {
    withRepo(
      { [THEME]: 'export const theme = {};\n' },
      {
        [THEME]: 'export const theme = { spacing: 8 };\n',
        [SNAPSHOT]: 'png-bytes',
      },
      'update baselines',
      (dir) => {
        const result = runGate(dir);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('updated baseline');
      },
    );
  });

  it('passes on the no-visual-change commit-message escape hatch', () => {
    withRepo(
      { [THEME]: 'export const theme = {};\n' },
      { [THEME]: 'export const theme = { spacing: 8 };\n' },
      'refactor: extract palette (no-visual-change)',
      (dir) => {
        const result = runGate(dir);
        expect(result.status).toBe(0);
        expect(result.stdout).toContain('no-visual-change');
      },
    );
  });

  it('ignores spec files under src/ - tests are not render output', () => {
    withRepo(
      {},
      {
        'apps/professional-portfolio/src/features/home/home.spec.ts':
          'it("x", () => {});\n',
      },
      'add spec',
      (dir) => {
        const result = runGate(dir);
        expect(result.status).toBe(0);
      },
    );
  });

  it('passes when no visual-affecting files changed', () => {
    withRepo({}, { 'docs/notes.md': 'hello\n' }, 'docs', (dir) => {
      const result = runGate(dir);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('skipped');
    });
  });
});
