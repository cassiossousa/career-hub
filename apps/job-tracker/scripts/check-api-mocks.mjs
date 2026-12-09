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
  collectApiFetchCalls,
  findDynamicOpeners,
  isApiLayerFile,
} from './api-fetch-scan.mjs';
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
// sites in api-fetch-scan.mjs instead.
const TRANSPORT_FILE = 'src/services/api/apiFetch.ts';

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

  if (rel !== TRANSPORT_FILE) {
    for (const opener of findDynamicOpeners(text, CALL_OPENER_RE, CALL_RE)) {
      const line = text.slice(0, opener.index).split('\n').length;
      dynamicCalls.push({
        method: opener.key.toLowerCase(),
        file: rel,
        line,
      });
    }
  }

  if (isApiLayerFile(rel, text)) {
    const { literal, dynamic } = collectApiFetchCalls(text);
    for (const match of literal) {
      const line = text.slice(0, match.index).split('\n').length;
      if (match.raw === null) {
        dynamicCalls.push({ method: match.method, file: rel, line });
        continue;
      }
      calls.push({
        method: match.method,
        path: normalizeClientPath(match.raw),
        file: rel,
        line,
      });
    }
    for (const match of dynamic) {
      const line = text.slice(0, match.index).split('\n').length;
      dynamicCalls.push({ method: match.method, file: rel, line });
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
