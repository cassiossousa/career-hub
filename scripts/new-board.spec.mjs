// Tests for apps/almost-apply/scripts/new-board.mjs - run with
// `node --test scripts/new-board.spec.mjs` (or npm run test:scripts).
// Each case builds a throwaway app-root fixture containing the splice
// anchors the generator edits, then runs the real script via --root.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeTmpRoot, runRepoScript, runScript } from './spec-helpers.mjs';

const SCRIPT = 'apps/almost-apply/scripts/new-board.mjs';

// Minimal mirrors of the real splice targets: the generator fails loudly
// when an anchor is missing, so fixtures must carry the exact strings.
const BOUNDARY_FIXTURE = `export type SiteDriverId = 'solides' | 'greenhouse';

export const SITE_REGISTRY = [
  { siteId: 'solides' },
];

function hostMatches() {}
`;

const DISPATCHER_FIXTURE = `import { runGreenhouseFill } from './greenhouse/driver';
import { runSolidesFill } from './solides/driver';

const DRIVERS = {
  solides: runSolidesFill,
  greenhouse: runGreenhouseFill,
};
`;

function fixtureApp(extra = {}) {
  return {
    'src/boards/boundary.ts': BOUNDARY_FIXTURE,
    'src/boards/runBoundedFill.ts': DISPATCHER_FIXTURE,
    ...extra,
  };
}

function withFixture(files, fn) {
  const root = makeTmpRoot('new-board-', files);
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function runNewBoard(root, args) {
  return runScript(root, SCRIPT, args);
}

function expectNewBoardFailure(root, args, stderrPattern) {
  const result = runNewBoard(root, args);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, stderrPattern);
}

test('scaffolds driver, spec, entrypoint and wires boundary + dispatcher', () => {
  withFixture(fixtureApp(), (root) => {
    const result = runNewBoard(root, ['acme-board']);
    assert.equal(result.status, 0, result.stderr);

    const driverPath = path.join(root, 'src/boards/acme-board/driver.ts');
    const specPath = path.join(root, 'src/boards/acme-board/driver.spec.ts');
    const entryPath = path.join(root, 'entrypoints/acme-board.content.ts');
    for (const p of [driverPath, specPath, entryPath]) {
      assert.ok(existsSync(p), `missing ${p}`);
    }

    const driver = readFileSync(driverPath, 'utf8');
    assert.match(driver, /export async function runAcmeBoardFill\(/);
    assert.match(driver, /authorizePageFill/);
    assert.match(driver, /NEVER click submit-like controls/);

    const spec = readFileSync(specPath, 'utf8');
    assert.match(spec, /runAcmeBoardFill/);
    assert.match(spec, /siteEntryFor\('acme-board'\)/);

    const entry = readFileSync(entryPath, 'utf8');
    assert.match(entry, /defineContentScript/);
    assert.match(entry, /runBoundedFill/);

    const boundary = readFileSync(
      path.join(root, 'src/boards/boundary.ts'),
      'utf8',
    );
    assert.match(
      boundary,
      /SiteDriverId = 'solides' \| 'greenhouse' \| 'acme-board'/,
    );
    assert.match(boundary, /siteId: 'acme-board'/);
    assert.match(boundary, /driver: 'acme-board'/);
    // Inert until real inspection: no hosts, null spec.
    assert.match(boundary, /hosts: \[\]/);
    assert.match(boundary, /defaultSpec: null/);

    const dispatcher = readFileSync(
      path.join(root, 'src/boards/runBoundedFill.ts'),
      'utf8',
    );
    assert.match(
      dispatcher,
      /import \{ runAcmeBoardFill \} from '\.\/acme-board\/driver';/,
    );
    // Kebab siteIds must be quoted - bare `acme-board:` is a syntax error.
    assert.match(dispatcher, /'acme-board': runAcmeBoardFill,/);
  });
});

test('kebab name maps to PascalCase driver function', () => {
  withFixture(fixtureApp(), (root) => {
    const result = runNewBoard(root, ['my-cool-board']);
    assert.equal(result.status, 0, result.stderr);
    const driver = readFileSync(
      path.join(root, 'src/boards/my-cool-board/driver.ts'),
      'utf8',
    );
    assert.match(driver, /runMyCoolBoardFill/);
  });
});

test('rejects non-kebab names', () => {
  withFixture(fixtureApp(), (root) => {
    for (const bad of ['Bad_Name', 'trail-', 'has space', 'a--b']) {
      const result = runNewBoard(root, [bad]);
      assert.equal(result.status, 1, `expected failure for '${bad}'`);
      assert.match(result.stderr, /kebab-case/);
    }
  });
});

test('fails when the board dir or entrypoint already exists', () => {
  withFixture(
    fixtureApp({ 'src/boards/acme-board/driver.ts': 'existing\n' }),
    (root) => {
      expectNewBoardFailure(root, ['acme-board'], /already exists/);
    },
  );
});

test('fails when the siteId is already registered', () => {
  withFixture(
    fixtureApp({
      'src/boards/boundary.ts': BOUNDARY_FIXTURE.replace(
        "'solides' | 'greenhouse'",
        "'solides' | 'greenhouse' | 'acme-board'",
      ),
    }),
    (root) => {
      expectNewBoardFailure(root, ['acme-board'], /already registered/);
    },
  );
});

test('fails loudly when a splice anchor is missing', () => {
  withFixture(
    fixtureApp({
      'src/boards/runBoundedFill.ts': 'const DRIVERS = {};\n',
    }),
    (root) => {
      // spliceDriverImport throws before the record splice is reached.
      expectNewBoardFailure(
        root,
        ['acme-board'],
        /no driver import block|anchor not found/,
      );
    },
  );
});

test('fails when a splice anchor is ambiguous', () => {
  withFixture(
    fixtureApp({
      'src/boards/runBoundedFill.ts': `${DISPATCHER_FIXTURE}
const anotherDrivers = {
  greenhouse: runGreenhouseFill,
};
`,
    }),
    (root) => {
      expectNewBoardFailure(
        root,
        ['acme-board'],
        /ambiguous anchor for DRIVERS record/,
      );
      assert.ok(!existsSync(path.join(root, 'src/boards/acme-board')));
      assert.ok(
        !existsSync(path.join(root, 'entrypoints/acme-board.content.ts')),
      );
    },
  );
});

test('--dry-run reports writes without touching the tree', () => {
  withFixture(fixtureApp(), (root) => {
    const result = runNewBoard(root, ['acme-board', '--dry-run']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /would write/);
    assert.match(result.stdout, /would edit/);
    assert.ok(
      !existsSync(path.join(root, 'src/boards/acme-board')),
      'dry-run must not create files',
    );
  });
});

test('driver import lands in sorted position among ./<board>/driver imports', () => {
  withFixture(fixtureApp(), (root) => {
    const result = runNewBoard(root, ['aaa-board']);
    assert.equal(result.status, 0, result.stderr);
    const dispatcher = readFileSync(
      path.join(root, 'src/boards/runBoundedFill.ts'),
      'utf8',
    );
    const aaa = dispatcher.indexOf("'./aaa-board/driver'");
    const gh = dispatcher.indexOf("'./greenhouse/driver'");
    assert.ok(aaa !== -1 && gh !== -1);
    assert.ok(aaa < gh, 'aaa-board import should sort before greenhouse');
  });
});

test('dry-run against the real app root resolves anchors', () => {
  const result = runRepoScript(SCRIPT, ['acme-board', '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /would write .*acme-board/);
});
