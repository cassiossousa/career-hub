// Tests for apps/almost-apply/scripts/scaffold-board.mjs - run with
// `node --test scripts/scaffold-board.spec.mjs` (or npm run check-scripts).
// Each case builds a throwaway app-root fixture containing the splice
// anchors the generator edits, then runs the real script via --root.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { makeTmpRoot, runRepoScript, runScript } from './spec-helpers.mjs';

const SCRIPT = 'apps/almost-apply/scripts/scaffold-board.mjs';
const BOARD_NAME = 'acme-board';
const BOARD_DRIVER = 'runAcmeBoardFill';

// Minimal mirrors of the real splice targets: the generator fails loudly
// when an anchor is missing, so fixtures must carry the exact strings.
const SITE_REGISTRY_FIXTURE = `const SITE_DRIVER_IDS = [
  'solides',
  'greenhouse',
] as const;

export type SiteDriverId = (typeof SITE_DRIVER_IDS)[number];

export const SITE_REGISTRY = [
  { siteId: 'solides' },
];
`;

const DISPATCHER_FIXTURE = `import { runAshbyFill } from './ashby/driver';
import { runGreenhouseFill } from './greenhouse/driver';
import { runSolidesFill } from './solides/driver';

const DRIVERS = {
  greenhouse: runGreenhouseFill,
  solides: runSolidesFill,
  ashby: runAshbyFill,
};
`;

function fixtureApp(extra = {}) {
  return {
    'src/boards/siteRegistry.ts': SITE_REGISTRY_FIXTURE,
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
    const result = runNewBoard(root, [BOARD_NAME]);
    assert.equal(result.status, 0, result.stderr);

    const driverPath = path.join(root, `src/boards/${BOARD_NAME}/driver.ts`);
    const specPath = path.join(root, `src/boards/${BOARD_NAME}/driver.spec.ts`);
    const entryPath = path.join(root, `entrypoints/${BOARD_NAME}.content.ts`);
    for (const p of [driverPath, specPath, entryPath]) {
      assert.ok(existsSync(p), `missing ${p}`);
    }

    const driver = readFileSync(driverPath, 'utf8');
    assert.ok(driver.includes(`export async function ${BOARD_DRIVER}(`));
    assert.match(driver, /authorizePageFill/);
    assert.match(driver, /NEVER click submit-like controls/);

    const spec = readFileSync(specPath, 'utf8');
    assert.ok(spec.includes(BOARD_DRIVER));
    assert.ok(spec.includes(`siteEntryFor('${BOARD_NAME}')`));

    const entry = readFileSync(entryPath, 'utf8');
    assert.match(entry, /defineContentScript/);
    assert.match(entry, /runBoundedFill/);

    const registry = readFileSync(
      path.join(root, 'src/boards/siteRegistry.ts'),
      'utf8',
    );
    assert.match(registry, /'acme-board',\n\] as const/);
    assert.ok(registry.includes(`siteId: '${BOARD_NAME}'`));
    assert.ok(registry.includes(`driver: '${BOARD_NAME}'`));
    // Inert until real inspection: no hosts, null spec.
    assert.match(registry, /hosts: \[\]/);
    assert.match(registry, /defaultSpec: null/);

    const dispatcher = readFileSync(
      path.join(root, 'src/boards/runBoundedFill.ts'),
      'utf8',
    );
    assert.ok(
      dispatcher.includes(
        `import { ${BOARD_DRIVER} } from './${BOARD_NAME}/driver';`,
      ),
    );
    // Kebab siteIds must be quoted - bare `acme-board:` is a syntax error.
    assert.ok(dispatcher.includes(`'${BOARD_NAME}': ${BOARD_DRIVER},`));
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
    fixtureApp({
      [`src/boards/${BOARD_NAME}/driver.ts`]: 'existing\n',
    }),
    (root) => {
      expectNewBoardFailure(root, [BOARD_NAME], /already exists/);
    },
  );
});

test('fails when the siteId is already registered', () => {
  withFixture(
    fixtureApp({
      'src/boards/siteRegistry.ts': SITE_REGISTRY_FIXTURE.replace(
        "  'greenhouse',",
        `  'greenhouse',\n  '${BOARD_NAME}',`,
      ),
    }),
    (root) => {
      expectNewBoardFailure(root, [BOARD_NAME], /already registered/);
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
        [BOARD_NAME],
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
  ashby: runAshbyFill,
};
`,
    }),
    (root) => {
      expectNewBoardFailure(
        root,
        [BOARD_NAME],
        /ambiguous anchor for DRIVERS record/,
      );
      assert.ok(!existsSync(path.join(root, `src/boards/${BOARD_NAME}`)));
      assert.ok(
        !existsSync(path.join(root, `entrypoints/${BOARD_NAME}.content.ts`)),
      );
    },
  );
});

test('--dry-run reports writes without touching the tree', () => {
  withFixture(fixtureApp(), (root) => {
    const result = runNewBoard(root, [BOARD_NAME, '--dry-run']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /would write/);
    assert.match(result.stdout, /would edit/);
    assert.ok(
      !existsSync(path.join(root, `src/boards/${BOARD_NAME}`)),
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
  const result = runRepoScript(SCRIPT, [BOARD_NAME, '--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  const output = result.stdout.replaceAll('\\', '/');
  assert.ok(output.includes(`/src/boards/${BOARD_NAME}/driver.ts`));
});
