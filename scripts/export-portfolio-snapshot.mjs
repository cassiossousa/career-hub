import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createLogger } from './logger.mjs';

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
const log = createLogger('export-portfolio-snapshot');

async function fetchJson(route) {
  const response = await fetch(`${API_BASE}${route}`);
  if (!response.ok) {
    throw new Error(`${route} -> HTTP ${response.status}`);
  }
  return response.json();
}

const SITE_SHAPE_ERROR = '/api/portfolio/site returned an unexpected shape';

function assertDocumentBasics(documents) {
  for (const [locale, doc] of Object.entries(documents)) {
    if (!doc || typeof doc !== 'object' || !doc.basics) {
      throw new Error(`/api/portfolio/site document "${locale}" is malformed`);
    }
  }
}

function assertDocumentsShape(documents) {
  if (
    typeof documents !== 'object' ||
    documents === null ||
    Array.isArray(documents) ||
    Object.keys(documents).length === 0
  ) {
    throw new Error(SITE_SHAPE_ERROR);
  }
  assertDocumentBasics(documents);
}

function assertSiteShape(site) {
  if (!site || typeof site !== 'object' || !site.documents) {
    throw new Error(SITE_SHAPE_ERROR);
  }
  assertDocumentsShape(site.documents);
}

export function assertProjectsShape(projects) {
  if (
    typeof projects !== 'object' ||
    projects === null ||
    Array.isArray(projects)
  ) {
    throw new Error('/api/portfolio/site projects is not a locale map');
  }
  for (const [locale, list] of Object.entries(projects)) {
    if (!Array.isArray(list)) {
      throw new Error(
        `/api/portfolio/site projects["${locale}"] is not a list`,
      );
    }
  }
}

function snapshotPath(locale) {
  return path.join(DATA_DIR, `portfolio.snapshot.${locale}.json`);
}

// UTF-8 text mis-decoded as cp1252/latin-1 leaves lead bytes (U+00C0-U+00FF)
// trailed by continuation-range chars (U+0080-U+00BF); U+FFFD means data was
// already lossily corrupted upstream. Either must never reach the snapshot.
const MOJIBAKE_PAIR = /[\u00C0-\u00FF][\u0080-\u00BF]/;

// AI-typography giveaways: dash codepoints U+2010-U+2015, ellipsis U+2026,
// curly quotes U+2018/U+2019/U+201C/U+201D. Portfolio text uses "-" only;
// accented letters stay legal for pt-BR content.
const BANNED_TYPOGRAPHY = /[‐-―…‘’“”]/gu;

function assertCleanString(value, trail) {
  if (value.includes('�') || MOJIBAKE_PAIR.test(value)) {
    throw new Error(
      `mojibake or replacement char detected at ${trail}: ${JSON.stringify(value.slice(0, 80))}`,
    );
  }
  const banned = value.match(BANNED_TYPOGRAPHY);
  if (banned) {
    const code = `U+${banned[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
    throw new Error(
      `banned typography ${code} at ${trail}: ${JSON.stringify(value.slice(0, 80))}`,
    );
  }
}

function assertCleanArray(value, trail) {
  value.forEach((item, i) => {
    assertCleanUnicode(item, `${trail}[${i}]`);
  });
}

function assertCleanObject(value, trail) {
  for (const [key, item] of Object.entries(value)) {
    assertCleanUnicode(item, trail ? `${trail}.${key}` : key);
  }
}

export function assertCleanUnicode(value, trail = '') {
  if (typeof value === 'string') {
    assertCleanString(value, trail);
    return;
  }
  if (Array.isArray(value)) {
    assertCleanArray(value, trail);
    return;
  }
  if (value && typeof value === 'object') {
    assertCleanObject(value, trail);
  }
}

// Each snapshot file carries its own locale's GitHub projects; locales
// missing from the API map fall back to the base locale's list.
export function projectsForLocale(site, locale) {
  const projects = site.projects ?? {};
  return projects[locale] ?? projects.en ?? [];
}

export function buildSnapshots(site, locales) {
  const generatedAt = new Date().toISOString();
  return locales.map((locale) => ({
    path: snapshotPath(locale),
    data: {
      locale,
      generatedAt,
      document: site.documents[locale],
      projects: projectsForLocale(site, locale),
    },
  }));
}

async function readSnapshot(file) {
  return fs
    .readFile(file, 'utf8')
    .then((text) => JSON.parse(text))
    .catch((error) => {
      log.warn(`cannot read snapshot ${file}`, { error: String(error) });
      return null;
    });
}

// generatedAt is a write timestamp - drift check compares content only.
function snapshotContentDiffers(existing, data) {
  const expected = { ...data };
  const actual = { ...existing };
  delete expected.generatedAt;
  delete actual.generatedAt;
  return JSON.stringify(actual) !== JSON.stringify(expected);
}

async function checkSnapshots(snapshots, locales) {
  let stale = false;
  for (const { path: file, data } of snapshots) {
    const existing = await readSnapshot(file);
    if (snapshotContentDiffers(existing, data)) {
      log.error(
        `${path.relative(REPO_ROOT, file)} is stale - run ` +
          '`npm run check-export-snapshot`',
      );
      stale = true;
    }
  }
  if (stale) process.exit(1);
  log.info(`portfolio snapshots up to date (${locales.join(', ')})`);
}

async function writeSnapshots(snapshots, projectCount) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  for (const { path: file, data } of snapshots) {
    await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  }
  const written = snapshots
    .map(({ path: file }) => path.relative(REPO_ROOT, file))
    .join(', ');
  log.info(`wrote ${written} (${projectCount} projects)`);
}

async function main() {
  const site = await fetchJson('/api/portfolio/site');
  assertSiteShape(site);
  // `projects` is absent on API versions predating ADR 0047 - tolerate it
  // so the snapshot still exports documents-only content.
  if (site.projects !== undefined) assertProjectsShape(site.projects);
  assertCleanUnicode(site.documents, 'documents');
  if (site.projects !== undefined) {
    assertCleanUnicode(site.projects, 'projects');
  }

  const locales = Object.keys(site.documents).toSorted();
  const snapshots = buildSnapshots(site, locales);
  if (CHECK) {
    await checkSnapshots(snapshots, locales);
    return;
  }
  await writeSnapshots(snapshots, projectsForLocale(site, 'en').length);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  main().catch((error) => {
    log.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
