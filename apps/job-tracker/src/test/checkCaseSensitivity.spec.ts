import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { makeFixtureRepo } from './gitRepoFixture';
import { findRepoRoot } from './repoRoot';

// check-case-sensitivity wraps git-detect-case-change --check (the gate
// keeps its npm script name; the tool replaced scripts/check-case-sensitivity.mjs).
const TOOL = path.join(
  findRepoRoot(__dirname),
  'node_modules',
  'git-detect-case-change',
  'dist',
  'index.cjs',
);

function runCheck(cwd: string) {
  return spawnSync(process.execPath, [TOOL, '--check'], {
    cwd,
    encoding: 'utf8',
  });
}

describe('check:case-sensitivity gate', () => {
  it('passes when tracked casing matches the working tree', () => {
    const repo = makeFixtureRepo();
    try {
      repo.write('src/MixedCase.ts');
      repo.commit('add file');
      const result = runCheck(repo.dir);
      expect(result.status).toBe(0);
    } finally {
      repo.dispose();
    }
  });

  it('fails when tracked paths collide on case-insensitive filesystems', () => {
    const repo = makeFixtureRepo();
    try {
      repo.write('src/MixedCase.ts');
      repo.commit('add file');
      // Inject a second index entry differing only by case and commit it -
      // reproduces the Windows->Linux break (two tracked paths that collide
      // on case-insensitive filesystems) without needing a real rename.
      const sha = repo.run(['hash-object', '-w', 'src/MixedCase.ts']).trim();
      repo.run([
        'update-index',
        '--add',
        '--cacheinfo',
        `100644,${sha},src/mixedcase.ts`,
      ]);
      repo.run(['commit', '-m', 'inject case variant']);
      const result = runCheck(repo.dir);
      expect(result.status).toBe(1);
      expect(result.stdout + result.stderr).toContain('mixedcase');
    } finally {
      repo.dispose();
    }
  });
});
