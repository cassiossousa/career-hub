import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  driverSource,
  entrypointSource,
  specSource,
  toPascal,
} from './board-scaffold-templates.mjs';

const ANCHORS = {
  union: "export type SiteDriverId = 'solides' | 'greenhouse';",
  registryEnd: '];\n\nfunction hostMatches',
  driversEnd: '  greenhouse: runGreenhouseFill,\n};',
};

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

  const boundaryPath = join(root, 'src', 'boards', 'boundary.ts');
  const dispatcherPath = join(root, 'src', 'boards', 'runBoundedFill.ts');
  for (const file of [boundaryPath, dispatcherPath]) {
    if (!existsSync(file)) {
      throw new Error(`scaffold-board: expected file missing: ${file}`);
    }
  }

  let boundary = readFileSync(boundaryPath, 'utf8');
  if (boundary.includes(`'${name}'`)) {
    throw new Error(`scaffold-board: siteId '${name}' is already registered`);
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
