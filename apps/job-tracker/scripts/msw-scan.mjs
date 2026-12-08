// Shared MSW mock-scanning helpers for check-api-mocks.mjs and
// check-mock-contract.mjs - one walker, one handler regex set, and one
// --app-root resolver so the two gates cannot drift apart.
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const METHODS = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
];
export const METHOD_PATTERN = METHODS.join('|');

// Matches `http.<method>('<path>')` or `http.<method>(PATH_CONST)` where the
// const is a module-level `const NAME = '/path'` string literal.
export const MOCK_RE = new RegExp(
  `http\\.(${METHOD_PATTERN})\\s*\\(\\s*(?:['"\`]([^'"\`]+)['"\`]|([A-Za-z_$][\\w$]*))`,
  'g',
);
export const CONST_RE = /\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*'([^'\n]+)'\s*;/g;

// --app-root <dir> / --app-root=<dir> lets falsification specs point the
// gate at a fixture tree; production runs scan the real app directory.
export function resolveAppRoot(argv, moduleUrl) {
  const appRootArg =
    argv.find((arg) => arg.startsWith('--app-root=')) ??
    (argv.includes('--app-root')
      ? `--app-root=${argv[argv.indexOf('--app-root') + 1] ?? ''}`
      : undefined);
  return appRootArg
    ? resolve(appRootArg.slice('--app-root='.length))
    : fileURLToPath(new URL('..', moduleUrl));
}

export function* walkTsFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walkTsFiles(full);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      yield full;
    }
  }
}

// Extracts { method, path } for every `http.<method>('<path>')` handler in
// a mock file's text, resolving module-level PATH_CONST references.
export function mockHandlersInText(text) {
  const consts = new Map();
  for (const decl of text.matchAll(CONST_RE)) {
    consts.set(decl[1], decl[2]);
  }
  const handlers = [];
  for (const match of text.matchAll(MOCK_RE)) {
    const raw = match[2] ?? consts.get(match[3]);
    if (raw === undefined) continue;
    handlers.push({ method: match[1].toLowerCase(), path: raw });
  }
  return handlers;
}
