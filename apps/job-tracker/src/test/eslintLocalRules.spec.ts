import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { findRepoRoot } from './repoRoot';

// @cassioss/eslint-plugin ports the retired check-logical-or-chains and
// check-lint-suppressions scripts into flat-config rules. These specs lint
// virtual files through `eslint --stdin` so the REAL eslint.config.ts
// wiring (plugin registration, files scope, typed projectService) is what
// gets falsified - a RuleTester unit test would not catch a bad glob.
const REPO_ROOT = findRepoRoot(__dirname);
const ESLINT = path.join(
  REPO_ROOT,
  'node_modules',
  'eslint',
  'bin',
  'eslint.js',
);
// --stdin-filename must name a path the flat config covers; the .ts case
// reuses a real project file so projectService can resolve its tsconfig.
const SCRIPT_PROBE = 'scripts/__localRulesProbe.mjs';
const APP_PROBE = 'apps/job-tracker/src/app/env.ts';

function lintStdin(filename: string, code: string) {
  return spawnSync(
    process.execPath,
    [ESLINT, '--stdin', '--stdin-filename', filename],
    { cwd: REPO_ROOT, encoding: 'utf8', input: code, timeout: 300000 },
  );
}

describe('eslint local rules (@cassioss/eslint-plugin)', () => {
  it('fails a flattened || chain over 4 leaf conditions', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const a=1,b=2,c=3,d=4,e=5,f=6;\n' +
        'export const x = a || (b || c) || d || e || f;\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/max-leaf-conditions');
  }, 300000);

  it('fails && and ?? chains over 4 leaf conditions', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const a=1,b=2,c=3,d=4,e=5;\n' +
        'export const x = a && b && c && d && e;\n' +
        'export const y = a ?? b ?? c ?? d ?? e;\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/max-leaf-conditions');
  }, 300000);

  it('counts leaves across mixed operators under one root', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const a=1,b=2,c=3,d=4,e=5,f=6;\n' +
        'export const x = a && (b || c || d || e || f);\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/max-leaf-conditions');
  }, 300000);

  it('passes at the 4-leaf boundary across mixed operators', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const w=1,x=2,y=3,z=4,v=5,p=6,q=7,r=8,s=9,t=10,u=11;\n' +
        'export const a = w || x || y || z;\n' +
        'export const b = p ?? q ?? r ?? s;\n' +
        'export const c = (t && u) || (v && w);\n' +
        'export const d = t || u || v || w;\n',
    );
    expect(result.status).toBe(0);
  }, 300000);

  it('fails suppression comments in any linted zone', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      '// eslint-disable-next-line no-console\nexport const y = 1;\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/no-lint-suppressions');
  }, 300000);

  it('ignores suppression patterns inside string literals', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'export const s = "eslint-disable @ts-ignore";\n' +
        "export const t = 'biome-ignore prettier-ignore';\n",
    );
    expect(result.status).toBe(0);
  }, 300000);

  it('fires inside app source under typed lint (projectService)', () => {
    const result = lintStdin(
      APP_PROBE,
      'declare const a: string|undefined,b: string|undefined,' +
        'c: string|undefined,d: string|undefined,' +
        'e: string|undefined,f: string|undefined;\n' +
        'export const x = a || b || c || d || e || f;\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/max-leaf-conditions');
  }, 300000);

  it('fails a number-suffix filename in a linted zone', () => {
    const result = lintStdin(
      SCRIPT_PROBE.replace('localRulesProbe', 'probe1'),
      'export const x = 1;\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/no-filename-number-suffix');
  }, 300000);

  it('checks non-JS filenames through the stub parser', () => {
    const result = lintStdin('docs/probe2.md', '# title\n');
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/no-filename-number-suffix');
  }, 300000);

  it('honors the number-suffix allowlist', () => {
    const result = lintStdin('.devin/hooks.v1.json', '{}\n');
    expect(result.status).toBe(0);
  }, 300000);
});

describe('eslint grab-bag import ban (no-restricted-syntax)', () => {
  const APP_SPEC_PROBE = 'apps/job-tracker/src/services/api/apiFetch.spec.ts';

  it('fails alias and relative imports into utils/helpers/lib/common/shared', () => {
    const result = lintStdin(
      APP_PROBE,
      "import { a } from '@/lib/leaf';\n" +
        "import { b } from '../shared/bag';\n" +
        "import { c } from './utils';\n" +
        'export const x = [a, b, c];\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Grab-bag module paths');
  }, 300000);

  it('fails grab-bag imports inside spec files', () => {
    const result = lintStdin(
      APP_SPEC_PROBE,
      "import { helper } from '../../testkit/helpers';\n" +
        'export const y = helper;\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('Grab-bag module paths');
  }, 300000);

  it('passes domain-named, testkit, and package-subpath imports', () => {
    const result = lintStdin(
      APP_PROBE,
      "import { a } from '@/features/jobs/jobRows';\n" +
        "import { b } from '../../testkit/specHelpers';\n" +
        "import { c } from '@career-hub/ui/components';\n" +
        'export const x = [a, b, c];\n',
    );
    expect(result.status).toBe(0);
  }, 300000);
});

describe('eslint no-boolean-dispatch (@cassioss/eslint-plugin)', () => {
  it('fails predicate bags dispatched via .includes(true)', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const isA = () => true;\n' +
        'const isB = () => false;\n' +
        'const isC = () => true;\n' +
        'export const skipped = ![isA(), isB(), isC()].includes(true);\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/no-boolean-dispatch');
  }, 300000);

  it('fails inline .map().every(Boolean) dispatch chains', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const check = (n) => n > 0;\n' +
        'export const allOk = [1, 2, 3].map((n) => check(n)).every(Boolean);\n',
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('@cassioss/no-boolean-dispatch');
  }, 300000);

  it('passes a named intermediate before .every(Boolean)', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'const check = (n) => n > 0;\n' +
        'const results = [1, 2, 3].map((n) => check(n));\n' +
        'export const allOk = results.every(Boolean);\n',
    );
    expect(result.status).toBe(0);
  }, 300000);

  it('passes data arrays consumed by .some(Boolean)', () => {
    const result = lintStdin(
      SCRIPT_PROBE,
      'export const present = (a, b, c) => [a, b, c].some(Boolean);\n',
    );
    expect(result.status).toBe(0);
  }, 300000);
});
