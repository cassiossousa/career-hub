import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  driverSource,
  entrypointSource,
  specSource,
  toPascal,
} from './board-scaffold-templates.mjs';

const ANCHORS = {
  registryEnd: '\n];',
  driversEnd: '  ashby: runAshbyFill,\n};',
};

const IDS_RE = /const SITE_DRIVER_IDS = \[[\s\S]*?\]\s*as const\s*;/;

function spliceDriverId(source, name) {
  const match = IDS_RE.exec(source);
  if (!match) {
    throw new Error(
      'scaffold-board: anchor not found for SITE_DRIVER_IDS - the target file changed shape; ' +
        'wire the board manually or update board-scaffold-plan.mjs',
    );
  }
  const close = /\]\s*as const\s*;/.exec(match[0]);
  const insertAt = match.index + match[0].length - close[0].length;
  return `${source.slice(0, insertAt)}  '${name}',\n${source.slice(insertAt)}`;
}

function spliceOnce(source, anchor, replacement, what) {
  const idx = source.indexOf(anchor);
  if (idx === -1) {
    throw new Error(
      `scaffold-board: anchor not found for ${what} - the target file changed shape; ` +
        'wire the board manually or update ANCHORS in scripts/scaffold-board.mjs',
    );
  }
  if (source.indexOf(anchor, idx + anchor.length) !== -1) {
    throw new Error(
      `scaffold-board: ambiguous anchor for ${what} - found more than one match; ` +
        'wire the board manually or update ANCHORS',
    );
  }
  return source.slice(0, idx) + replacement + source.slice(idx + anchor.length);
}

function spliceRegistryEntry(source, name, pascal) {
  const entry = `\n  {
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
  },`;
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
    .filter((entry) => entry?.spec.endsWith('/driver'));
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
      'scaffold-board: no driver import block found in runBoundedFill.ts',
    );
  }
  lines.splice(at, 0, importLine);
  return lines.join('\n');
}

function spliceDriversRecord(source, name, pascal) {
  return spliceOnce(
    source,
    ANCHORS.driversEnd,
    `  '${name}': run${pascal}Fill,\n${ANCHORS.driversEnd}`,
    'DRIVERS record',
  );
}

export function planWrites(root, name) {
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

  const registryPath = join(root, 'src', 'boards', 'siteRegistry.ts');
  const dispatcherPath = join(root, 'src', 'boards', 'runBoundedFill.ts');
  for (const file of [registryPath, dispatcherPath]) {
    if (!existsSync(file)) {
      throw new Error(`scaffold-board: expected file missing: ${file}`);
    }
  }

  let registry = readFileSync(registryPath, 'utf8');
  if (registry.includes(`'${name}'`)) {
    throw new Error(`scaffold-board: siteId '${name}' is already registered`);
  }
  registry = spliceDriverId(registry, name);
  registry = spliceRegistryEntry(registry, name, pascal);

  let dispatcher = readFileSync(dispatcherPath, 'utf8');
  dispatcher = spliceDriverImport(dispatcher, name, pascal);
  dispatcher = spliceDriversRecord(dispatcher, name, pascal);

  return {
    writes,
    edits: [
      { path: registryPath, content: registry },
      { path: dispatcherPath, content: dispatcher },
    ],
  };
}
