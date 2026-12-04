#!/usr/bin/env node
/**
 * Scaffolds a new job-board driver for apps/almost-apply.
 *
 * Creates the board slice and wires it into the three registration points:
 *   - src/boards/<name>/driver.ts      (single-page driver skeleton)
 *   - src/boards/<name>/driver.spec.ts (jsdom spec skeleton)
 *   - entrypoints/<name>.content.ts    (WXT content-script shell)
 *   - src/boards/boundary.ts           (SiteDriverId union + SITE_REGISTRY)
 *   - src/boards/runBoundedFill.ts     (DRIVERS dispatch record)
 *
 * The registry entry ships inert: empty hosts + /^$/ path + defaultSpec
 * null means the board is hard-blocked until real DOM inspection fills in
 * hosts/pathPattern/defaultSpec (hill rule: never guess a boundary).
 *
 * Usage:
 *   node scripts/new-board.mjs <kebab-name> [--root <appDir>] [--dry-run]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = join(SCRIPT_DIR, '..');

const NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

// Exact anchors in the files we splice. If a refactor moves them the
// generator fails loudly instead of writing a half-registered board.
const ANCHORS = {
  union: "export type SiteDriverId = 'solides' | 'greenhouse';",
  registryEnd: '];\n\nfunction hostMatches',
  ghImport: "import { runGreenhouseFill } from './greenhouse/driver';",
  driversEnd: '  greenhouse: runGreenhouseFill,\n};',
};

function parseArgs(argv) {
  const args = { name: null, root: DEFAULT_ROOT, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg === '--root') {
      i += 1;
      args.root = argv[i];
      if (!args.root) throw new Error('--root requires a path');
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown argument: ${arg}`);
    } else if (args.name === null) {
      args.name = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }
  return args;
}

function toPascal(kebab) {
  return kebab
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function driverSource(name, pascal) {
  return `import type { ActiveFill } from '../../api/activeFill';
import type { FillFieldReport } from '../../api/types';
import { fillFields } from '../../fill/answers';
import { extractFields } from '../../fill/fields';
import { hasLoginWall } from '../../fill/navigation';
import { reportFill } from '../../messaging/report';
import { authorizePageFill, type DriverContext } from '../boundary';

const SETTLE_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * TODO(${name}): describe the board's apply flow (single page vs wizard,
 * settle behavior, login-wall signals) after inspecting the real DOM -
 * never guess the structure. NEVER click submit-like controls: the human
 * always presses submit.
 */
export async function run${pascal}Fill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];

  if (hasLoginWall()) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: 'login required - sign in, then retry the fill',
      pageCount: 0,
    });
    return;
  }

  // TODO(${name}): replace the fixed settle with whatever the real board
  // needs (field mount wait, wizard step detection, ...).
  await sleep(SETTLE_MS);

  // Hard gate: no verified submit boundary => no fills at all.
  const permit = authorizePageFill(ctx.entry, ctx.spec, document);
  if (!permit) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: \`submit boundary not found on \${ctx.entry.siteId} - refusing to fill\`,
      pageCount: 0,
    });
    return;
  }

  const fields = extractFields();
  await fillFields(fields, {
    active,
    grant: { permit, spec: ctx.spec },
    filled,
    missed,
  });

  await reportFill(active, { filled, missed, done: true, pageCount: 1 });
}
`;
}

function specSource(name, pascal) {
  return `/** @jest-environment jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import {
  type BrowserMock,
  driverReports,
  installCssEscape,
  makeActiveFill,
  makeFormField,
  type ReportMessage,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  type SentReport,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { run${pascal}Fill } from './driver';

// TODO(${name}): replace with the real board DOM captured during inspection -
// the mock must mirror observed structure, not an idealized form.
const BOARD_FORM = \`
  <form>
    <label for="email">Email*</label>
    <input id="email" aria-label="Email" />
    <button type="submit">Submit application</button>
  </form>\`;

const APPLY_URL = 'https://TODO-YOUR-BOARD-HOST.example.com/jobs/1';

const CTX = {
  entry: siteEntryFor('${name}'),
  // Inline spec: the scaffolded registry entry ships defaultSpec: null, so
  // defaultSpecFor('${name}') would throw until a real spec is defined.
  spec: { selector: 'button[type="submit"]' },
};

jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn<Promise<void>, [ReportMessage]>(),
    },
  },
}));

const { browser: browserMock } = jest.requireMock<BrowserMock>('wxt/browser');
const sendMessage = browserMock.runtime.sendMessage;
// jscpd:ignore-end

function boardFill(): ActiveFill {
  return makeActiveFill({
    runId: 1,
    provider: '${name}',
    applyUrl: APPLY_URL,
    slots: { email: 'ada@example.com' },
    formFields: [makeFormField({ key: 'email', label: 'Email' })],
  });
}

beforeAll(installCssEscape);

beforeEach(() => {
  resetDriverSpecDom('/jobs/1');
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = run${pascal}Fill(active, CTX);
  await jest.advanceTimersByTimeAsync(5_000);
  await run;
}

describe('run${pascal}Fill', () => {
  it('fills matchable fields, reports done, never clicks submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = BOARD_FORM;
    document
      .querySelector('button[type="submit"]')
      ?.addEventListener('click', submitSpy);

    await drive(boardFill());

    const sent: SentReport[] = driverReports(sendMessage);
    expect(sent.at(-1)?.done).toBe(true);
    expect(submitSpy).not.toHaveBeenCalled();
  });
});
`;
}

function entrypointSource(name) {
  return `import { defineContentScript } from 'wxt/utils/define-content-script';
import { runBoundedFill } from '../src/boards/runBoundedFill';

export default defineContentScript({
  // TODO(${name}): replace with the real board host patterns observed during
  // DOM inspection (e.g. 'https://boards.example.com/*').
  matches: ['https://TODO-YOUR-BOARD-HOST.example.com/*'],
  runAt: 'document_idle',
  main() {
    // Site/path gating lives in the boundary registry - non-application
    // pages resolve to no entry and stay inert.
    void runBoundedFill();
  },
});
`;
}

function spliceOnce(source, anchor, replacement, what) {
  const idx = source.indexOf(anchor);
  if (idx === -1) {
    throw new Error(
      `new-board: anchor not found for ${what} - the target file changed shape; ` +
        'wire the board manually or update ANCHORS in scripts/new-board.mjs',
    );
  }
  if (source.indexOf(anchor, idx + anchor.length) !== -1) {
    throw new Error(
      `new-board: ambiguous anchor for ${what} - found more than one match; ` +
        'wire the board manually or update ANCHORS',
    );
  }
  return source.slice(0, idx) + replacement + source.slice(idx + anchor.length);
}

function spliceRegistryEntry(source, name, pascal) {
  const entry = `  {
    siteId: '${name}',
    name: '${pascal}',
    // TODO(${name}): real hosts (leading dot = suffix match) and path regex
    // from DOM inspection. Empty hosts + /^$/ keep the board inert.
    hosts: [],
    pathPattern: /^$/,
    driver: '${name}',
    // TODO(${name}): SubmitBoundarySpec identifying the submit-limit control
    // (selector and/or labelPattern). null = hard-blocked until defined.
    defaultSpec: null,
    verify: 'submit-present',
  },
`;
  return spliceOnce(
    source,
    ANCHORS.registryEnd,
    `${entry}${ANCHORS.registryEnd}`,
    'SITE_REGISTRY',
  );
}

function spliceDriverImport(source, name, pascal) {
  const importLine = `import { run${pascal}Fill } from './${name}/driver';`;
  const lines = source.split('\n');
  const driverImports = lines
    .map((line, i) => {
      const match = /^import .* from '(\.\/[a-z0-9/-]+)';$/.exec(line);
      return match ? { line, i, spec: match[1] } : null;
    })
    .filter((entry) => entry !== null && entry.spec.endsWith('/driver'));
  const newSpec = `./${name}/driver`;
  const insertAt = driverImports.find(({ spec }) => spec > newSpec)?.i;
  const lastImport = driverImports.at(-1)?.i;
  const constIndex = lines.findIndex((line) =>
    line.startsWith('const DRIVERS'),
  );
  const at =
    insertAt ?? (lastImport !== undefined ? lastImport + 1 : constIndex);
  if (at < 0) {
    throw new Error(
      'new-board: no driver import block found in runBoundedFill.ts',
    );
  }
  lines.splice(at, 0, importLine);
  return lines.join('\n');
}

function spliceDriversRecord(source, name, pascal) {
  return spliceOnce(
    source,
    ANCHORS.driversEnd,
    // Keys are quoted: kebab siteIds are not valid bare identifiers.
    `  '${name}': run${pascal}Fill,\n${ANCHORS.driversEnd}`,
    'DRIVERS record',
  );
}

function planWrites(root, name) {
  const pascal = toPascal(name);
  const writes = [
    {
      path: join(root, 'src', 'boards', name, 'driver.ts'),
      content: driverSource(name, pascal),
    },
    {
      path: join(root, 'src', 'boards', name, 'driver.spec.ts'),
      content: specSource(name, pascal),
    },
    {
      path: join(root, 'entrypoints', `${name}.content.ts`),
      content: entrypointSource(name),
    },
  ];

  const boundaryPath = join(root, 'src', 'boards', 'boundary.ts');
  const dispatcherPath = join(root, 'src', 'boards', 'runBoundedFill.ts');
  for (const p of [boundaryPath, dispatcherPath]) {
    if (!existsSync(p)) {
      throw new Error(`new-board: expected file missing: ${p}`);
    }
  }

  let boundary = readFileSync(boundaryPath, 'utf8');
  if (boundary.includes(`'${name}'`)) {
    throw new Error(`new-board: siteId '${name}' is already registered`);
  }
  boundary = spliceOnce(
    boundary,
    ANCHORS.union,
    `export type SiteDriverId = 'solides' | 'greenhouse' | '${name}';`,
    'SiteDriverId union',
  );
  boundary = spliceRegistryEntry(boundary, name, pascal);

  let dispatcher = readFileSync(dispatcherPath, 'utf8');
  dispatcher = spliceDriverImport(dispatcher, name, pascal);
  dispatcher = spliceDriversRecord(dispatcher, name, pascal);

  return {
    writes,
    edits: [
      { path: boundaryPath, content: boundary },
      { path: dispatcherPath, content: dispatcher },
    ],
  };
}

function printUsage() {
  console.log(
    'Usage: node scripts/new-board.mjs <kebab-name> [--root <appDir>] [--dry-run]',
  );
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }
  if (!args.name) {
    printUsage();
    process.exitCode = 1;
    return;
  }
  if (!NAME_PATTERN.test(args.name)) {
    console.error(
      `new-board: '${args.name}' is not a kebab-case name ` +
        '(lowercase letters/digits, single dashes)',
    );
    process.exitCode = 1;
    return;
  }

  const boardDir = join(args.root, 'src', 'boards', args.name);
  const entrypoint = join(args.root, 'entrypoints', `${args.name}.content.ts`);
  if (existsSync(boardDir) || existsSync(entrypoint)) {
    console.error(`new-board: '${args.name}' already exists on disk`);
    process.exitCode = 1;
    return;
  }

  const { writes, edits } = planWrites(args.root, args.name);

  if (args.dryRun) {
    for (const w of writes) console.log(`would write ${w.path}`);
    for (const e of edits) console.log(`would edit  ${e.path}`);
    return;
  }

  for (const w of writes) {
    mkdirSync(dirname(w.path), { recursive: true });
    writeFileSync(w.path, w.content);
    console.log(`wrote ${w.path}`);
  }
  for (const e of edits) {
    writeFileSync(e.path, e.content);
    console.log(`edited ${e.path}`);
  }
  console.log(
    `\nBoard '${args.name}' scaffolded (inert until configured). Next steps:\n` +
      '  1. Inspect the real board DOM, then fill hosts/pathPattern/defaultSpec\n' +
      '     in src/boards/boundary.ts and matches in entrypoints/' +
      `${args.name}.content.ts\n` +
      '  2. Replace the BOARD_FORM mock in driver.spec.ts with the observed DOM\n' +
      '  3. Run: npm run test --workspace almost-apply && npm run compile --workspace almost-apply',
  );
}

// Same entrypoint guard as scripts/script-cli.mjs (kept inline: this script
// lives inside the app workspace, not the repo scripts/ dir).
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  main();
}
