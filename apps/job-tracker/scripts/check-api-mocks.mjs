#!/usr/bin/env node
/**
 * Guarantees every endpoint the job-tracker frontend calls through
 * `apiClient` has a corresponding MSW handler in `src/mocks/`.
 *
 * Scans all of `src` (excluding specs and mocks) for
 * `apiClient.<method>(<url>)` calls and for apiFetch wrapper calls
 * (`getJson`/`postJson`/`putJson`/`patchJson`/`deleteJson`/`getJsonOrNull`/
 * `fetchAllPages`) inside `src/services/api/`, normalizes the URL path
 * (`${expr}` -> `:param`, query string stripped), then requires a
 * matching `http.<method>('<path>')` registration in the mocks.
 * Path segments match when they are equal or the mock side is a
 * `:param`/`*` wildcard; a dynamic client segment therefore requires a
 * parameterized mock route, not a coincidental static one.
 *
 * Exits 1 and lists every uncovered call site when a route is missing.
 */
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  METHOD_PATTERN,
  mockHandlersInText,
  resolveAppRoot,
  walkTsFiles,
} from './msw-scan.mjs';

const APP_ROOT = resolveAppRoot(process.argv.slice(2), import.meta.url);
const SRC_DIR = join(APP_ROOT, 'src');
const MOCKS_DIR = join(SRC_DIR, 'mocks');

function isExcludedSource(file) {
  const rel = relative(SRC_DIR, file).replaceAll('\\', '/');
  return (
    rel.startsWith('mocks/') ||
    rel.startsWith('test/') ||
    /\.(spec|test)\.(ts|tsx)$/.test(rel)
  );
}

// Matches `apiClient.get<unknown>(` followed by a string/template literal.
const CALL_RE = new RegExp(
  `apiClient\\.(${METHOD_PATTERN})(?:<[^>]*>)?\\s*\\(\\s*` +
    '(`([^`]*)`|\'([^\']*)\'|"([^"]*)")',
  'g',
);
// Matches the call opener itself, to flag non-literal (dynamic) URLs.
const CALL_OPENER_RE = new RegExp(
  `apiClient\\.(${METHOD_PATTERN})(?:<[^>]*>)?\\s*\\(`,
  'g',
);
function stripQuery(path) {
  let depth = 0;
  for (let i = 0; i < path.length; i += 1) {
    const ch = path[i];
    if (ch === '$' && path[i + 1] === '{') {
      depth += 1;
      i += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
    } else if (ch === '?' && depth === 0) {
      return path.slice(0, i);
    }
  }
  return path;
}

function normalizeClientPath(raw) {
  const path = stripQuery(raw)
    .replaceAll('${', ':')
    .replace(/:[^/]+/g, (m) =>
      m.startsWith(':') && m.length > 1 ? ':param' : m,
    );
  return path;
}

function segments(path) {
  return path.split('/').filter((s) => s.length > 0);
}

function segmentMatches(mockSeg, clientSeg) {
  if (mockSeg === clientSeg) return true;
  if (mockSeg.startsWith(':') || mockSeg === '*') return true;
  return false;
}

function routeCovered(method, clientPath, mockRoutes) {
  const clientSegs = segments(clientPath);
  return mockRoutes.some(
    (route) =>
      route.method === method &&
      route.segments.length === clientSegs.length &&
      route.segments.every((mockSeg, i) =>
        segmentMatches(mockSeg, clientSegs[i]),
      ),
  );
}

// apiFetch.ts is the single transport module: its apiClient calls take the
// URL as a parameter, so literal coverage is enforced at the wrapper call
// sites below instead.
const TRANSPORT_FILE = 'src/services/api/apiFetch.ts';

// Endpoint modules call the apiFetch wrappers with literal first-arg URLs;
// each wrapper maps to exactly one HTTP method.
const WRAPPERS = {
  getJson: 'get',
  getJsonOrNull: 'get',
  postJson: 'post',
  putJson: 'put',
  patchJson: 'patch',
  deleteJson: 'delete',
};
const WRAPPER_RE = new RegExp(
  `\\b(${Object.keys(WRAPPERS).join('|')})\\s*(?:<[^>]*>)?\\s*\\(\\s*` +
    '(`([^`]*)`|\'([^\']*)\'|"([^"]*)")',
  'g',
);
// fetchAllPages takes the URL from a `urlFor` callback; its first /api
// literal inside the call is the endpoint (always a GET).
const FETCH_ALL_RE = /\bfetchAllPages\s*\(/g;
const FETCH_ALL_URL_RE = /[`'"]([^`'"]*\/api\/[^`'"]*)[`'"]/;
const WRAPPER_OPENER_RE = new RegExp(
  `\\b(${Object.keys(WRAPPERS).join('|')})\\s*(?:<[^>]*>)?\\s*\\(`,
  'g',
);

function isApiLayerFile(rel, text) {
  return (
    rel.startsWith('src/services/api/') &&
    !rel.includes('generated/') &&
    !rel.includes('schemas/') &&
    rel !== TRANSPORT_FILE &&
    rel !== 'src/services/api/client.ts' &&
    text.includes('apiFetch')
  );
}

const calls = [];
const dynamicCalls = [];

for (const file of walkTsFiles(SRC_DIR)) {
  if (isExcludedSource(file)) continue;
  const text = readFileSync(file, 'utf8');
  const rel = relative(APP_ROOT, file).replaceAll('\\', '/');

  for (const match of text.matchAll(CALL_RE)) {
    const method = match[1].toLowerCase();
    const raw = match[3] ?? match[4] ?? match[5] ?? '';
    const line = text.slice(0, match.index).split('\n').length;
    calls.push({ method, path: normalizeClientPath(raw), file: rel, line });
  }

  const literalSpans = [...text.matchAll(CALL_RE)].map((m) => [
    m.index,
    m.index + m[0].length,
  ]);
  for (const opener of text.matchAll(CALL_OPENER_RE)) {
    if (rel === TRANSPORT_FILE) continue;
    const after = text.slice(
      opener.index + opener[0].length,
      opener.index + opener[0].length + 40,
    );
    const isLiteral = /^[`'"]/.test(after.trimStart());
    const insideLiteral = literalSpans.some(
      ([s, e]) => opener.index >= s && opener.index < e,
    );
    if (!isLiteral && !insideLiteral) {
      const line = text.slice(0, opener.index).split('\n').length;
      dynamicCalls.push({ method: opener[1].toLowerCase(), file: rel, line });
    }
  }

  if (isApiLayerFile(rel, text)) {
    for (const match of text.matchAll(WRAPPER_RE)) {
      const method = WRAPPERS[match[1]];
      const raw = match[3] ?? match[4] ?? match[5] ?? '';
      const line = text.slice(0, match.index).split('\n').length;
      calls.push({ method, path: normalizeClientPath(raw), file: rel, line });
    }
    for (const match of text.matchAll(FETCH_ALL_RE)) {
      const window = text.slice(match.index, match.index + 600);
      const urlMatch = FETCH_ALL_URL_RE.exec(window);
      const line = text.slice(0, match.index).split('\n').length;
      if (urlMatch === null) {
        dynamicCalls.push({ method: 'get', file: rel, line });
        continue;
      }
      calls.push({
        method: 'get',
        path: normalizeClientPath(urlMatch[1]),
        file: rel,
        line,
      });
    }
    const wrapperLiteralSpans = [...text.matchAll(WRAPPER_RE)].map((m) => [
      m.index,
      m.index + m[0].length,
    ]);
    for (const opener of text.matchAll(WRAPPER_OPENER_RE)) {
      const after = text.slice(
        opener.index + opener[0].length,
        opener.index + opener[0].length + 40,
      );
      const isLiteral = /^[`'"]/.test(after.trimStart());
      const insideLiteral = wrapperLiteralSpans.some(
        ([s, e]) => opener.index >= s && opener.index < e,
      );
      if (!isLiteral && !insideLiteral) {
        const line = text.slice(0, opener.index).split('\n').length;
        dynamicCalls.push({
          method: WRAPPERS[opener[1]],
          file: rel,
          line,
        });
      }
    }
  }
}

if (calls.length === 0) {
  console.error(
    'check-api-mocks: no apiClient calls found - scanner is broken or the API layer moved.',
  );
  process.exit(1);
}

const mockRoutes = [];
for (const file of walkTsFiles(MOCKS_DIR)) {
  const text = readFileSync(file, 'utf8');
  for (const handler of mockHandlersInText(text)) {
    mockRoutes.push({
      method: handler.method,
      segments: segments(handler.path),
    });
  }
}

const missing = calls.filter(
  (call) => !routeCovered(call.method, call.path, mockRoutes),
);

if (dynamicCalls.length > 0) {
  console.error('check-api-mocks: apiClient calls with non-literal URLs:');
  for (const call of dynamicCalls) {
    console.error(`  ${call.method.toUpperCase()} ${call.file}:${call.line}`);
  }
  process.exit(1);
}

if (missing.length > 0) {
  console.error('check-api-mocks: endpoints without MSW handlers:');
  for (const call of missing) {
    console.error(
      `  ${call.method.toUpperCase()} ${call.path}  (${call.file}:${call.line})`,
    );
  }
  process.exit(1);
}

const unique = new Set(calls.map((c) => `${c.method} ${c.path}`));
console.log(
  `check-api-mocks: OK - ${calls.length} call sites covering ${unique.size} unique routes, all mocked.`,
);
