import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const DATA_DIR = path.join(
  REPO_ROOT,
  'apps',
  'professional-portfolio',
  'src',
  'data',
);
const API_BASE = (process.env.API_URL ?? 'http://localhost:8000').replace(
  /\/+$/,
  '',
);
const CHECK = process.argv.includes('--check');

async function fetchJson(route) {
  const response = await fetch(`${API_BASE}${route}`);
  if (!response.ok) {
    throw new Error(`${route} -> HTTP ${response.status}`);
  }
  return response.json();
}

function assertSiteShape(site) {
  if (
    !site ||
    typeof site !== 'object' ||
    !site.documents ||
    typeof site.documents !== 'object' ||
    Array.isArray(site.documents) ||
    Object.keys(site.documents).length === 0
  ) {
    throw new Error('/api/portfolio/site returned an unexpected shape');
  }
  for (const [locale, doc] of Object.entries(site.documents)) {
    if (!doc || typeof doc !== 'object' || !doc.basics) {
      throw new Error(`/api/portfolio/site document "${locale}" is malformed`);
    }
  }
}

function assertProjectsShape(payload) {
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(payload.projects)
  ) {
    throw new Error('/api/github/projects returned an unexpected shape');
  }
}

function snapshotPath(locale) {
  return path.join(DATA_DIR, `portfolio.snapshot.${locale}.json`);
}

// UTF-8 text mis-decoded as cp1252/latin-1 leaves lead bytes (U+00C0-U+00FF)
// trailed by continuation-range chars (U+0080-U+00BF); U+FFFD means data was
// already lossily corrupted upstream. Either must never reach the snapshot.
const MOJIBAKE_PAIR = /[\u00C0-\u00FF][\u0080-\u00BF]/;

export function assertCleanUnicode(value, trail = '') {
  if (typeof value === 'string') {
    if (value.includes('�') || MOJIBAKE_PAIR.test(value)) {
      throw new Error(
        `mojibake or replacement char detected at ${trail}: ${JSON.stringify(value.slice(0, 80))}`,
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => {
      assertCleanUnicode(item, `${trail}[${i}]`);
    });
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      assertCleanUnicode(item, trail ? `${trail}.${key}` : key);
    }
  }
}

async function main() {
  const [site, github] = await Promise.all([
    fetchJson('/api/portfolio/site'),
    fetchJson('/api/github/projects'),
  ]);
  assertSiteShape(site);
  assertProjectsShape(github);
  assertCleanUnicode(site.documents, 'documents');
  assertCleanUnicode(github.projects, 'projects');

  const locales = Object.keys(site.documents).toSorted();
  const generatedAt = new Date().toISOString();
  const snapshots = locales.map((locale) => ({
    path: snapshotPath(locale),
    data: {
      locale,
      generatedAt,
      document: site.documents[locale],
      projects: github.projects,
    },
  }));

  if (CHECK) {
    // generatedAt is a write timestamp — drift check compares content only.
    let stale = false;
    for (const { path: file, data } of snapshots) {
      const existing = await fs
        .readFile(file, 'utf8')
        .then((text) => JSON.parse(text))
        .catch(() => null);
      const expected = { ...data };
      const actual = { ...existing };
      delete expected.generatedAt;
      delete actual.generatedAt;
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        console.error(
          `${path.relative(REPO_ROOT, file)} is stale — run ` +
            '`npm run export:portfolio-snapshot`',
        );
        stale = true;
      }
    }
    if (stale) process.exit(1);
    console.log(`portfolio snapshots up to date (${locales.join(', ')})`);
    return;
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  for (const { path: file, data } of snapshots) {
    await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  }
  const written = snapshots
    .map(({ path: file }) => path.relative(REPO_ROOT, file))
    .join(', ');
  console.log(`wrote ${written} (${github.projects.length} projects)`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
