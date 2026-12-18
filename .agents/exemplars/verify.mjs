#!/usr/bin/env node
// Fitness command for the `neighbors-as-good-examples` hill: counts
// curated exemplar entries in index.json that resolve to real files -
// in this repo or in sibling checkouts - and fails on broken paths,
// schema violations, or exemplars nobody cites.
//
// An exemplar only counts when agents can actually find it: its `id`
// must appear verbatim in a citation surface (AGENTS.md,
// .agents/context/**, .agents/skills/**). Citing inside this directory
// or the hill file does not count - those are registry-internal.
//
// Usage: node .agents/exemplars/verify.mjs   (exit 1 on any violation)

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const AREAS = Object.freeze([
  'apps/job-tracker',
  'apps/almost-apply',
  'apps/professional-portfolio',
  'packages/ui',
  'packages/i18n',
  'scripts',
  'orchestrators',
  'e2e',
  '.agents',
]);

// `repo: "career-hub"` means THIS repository - whatever checkout the
// registry is read from (main checkout or a worktree). Any other repo
// value resolves as a sibling checkout at <root>/../<repo>.
const SELF_REPO = 'career-hub';
const MIN_WHY_LENGTH = 20;
const ID_RE = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;
const LINK_RE = /^https:\/\//;

const CITATION_DIRS = ['.agents/context', '.agents/skills'];
const CITATION_FILES = ['AGENTS.md'];

function repoRoot() {
  // .agents/exemplars/verify.mjs -> repo root is two levels up.
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateEntry(ex, index, errors) {
  const at = `exemplars[${index}]`;
  if (!isPlainObject(ex)) {
    errors.push(`${at}: must be an object`);
    return;
  }
  if (typeof ex.id !== 'string' || !ID_RE.test(ex.id)) {
    errors.push(`${at}.id: must match ${ID_RE}`);
  }
  if (!AREAS.includes(ex.area)) {
    errors.push(`${at}.area: must be one of ${AREAS.join(', ')}`);
  }
  if (typeof ex.why !== 'string' || ex.why.trim().length < MIN_WHY_LENGTH) {
    errors.push(`${at}.why: needs >= ${MIN_WHY_LENGTH} chars of rationale`);
  }
  const kind = ex.kind ?? 'file';
  if (kind === 'link') {
    if (typeof ex.url !== 'string' || !LINK_RE.test(ex.url)) {
      errors.push(`${at}.url: link exemplars need an https URL`);
    }
    if (typeof ex.commit !== 'string' || ex.commit.length === 0) {
      errors.push(`${at}.commit: link exemplars need a pinned commit`);
    }
    return;
  }
  if (kind !== 'file') {
    errors.push(`${at}.kind: must be "file" or "link"`);
    return;
  }
  if (typeof ex.repo !== 'string' || ex.repo.length === 0) {
    errors.push(`${at}.repo: required for file exemplars`);
  }
  if (!isValidRelPath(ex.path)) {
    errors.push(
      `${at}.path: must be a forward-slash repo-relative path without '..'`,
    );
  }
}

function isValidRelPath(p) {
  if (typeof p !== 'string' || p.length === 0) return false;
  return (
    !path.isAbsolute(p) && !p.includes('\\') && !p.split('/').includes('..')
  );
}

export function loadRegistry(root) {
  const file = path.join(root, '.agents', 'exemplars', 'index.json');
  const errors = [];
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    return { exemplars: [], errors: [`cannot read ${file}: ${error.message}`] };
  }
  if (doc.version !== 1) {
    errors.push('index.json: version must be 1');
  }
  if (!Array.isArray(doc.exemplars)) {
    errors.push('index.json: exemplars must be an array');
    return { exemplars: [], errors };
  }
  const seen = new Set();
  doc.exemplars.forEach((ex, index) => {
    validateEntry(ex, index, errors);
    if (typeof ex?.id === 'string') {
      if (seen.has(ex.id)) errors.push(`duplicate exemplar id: ${ex.id}`);
      seen.add(ex.id);
    }
  });
  return { exemplars: doc.exemplars, errors };
}

// 'verified' | 'broken' | 'repo-missing' | 'link'
export function exemplarStatus(ex, root) {
  if ((ex.kind ?? 'file') === 'link') return 'link';
  const base = ex.repo === SELF_REPO ? root : path.resolve(root, '..', ex.repo);
  if (!existsSync(base)) return 'repo-missing';
  const rel = ex.path.split('/').join(path.sep);
  return existsSync(path.join(base, rel)) ? 'verified' : 'broken';
}

function walkMarkdown(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkMarkdown(full, out);
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

// All surface text an exemplar id may be cited from, concatenated.
export function citationText(root) {
  const files = CITATION_FILES.map((f) => path.join(root, f));
  for (const dir of CITATION_DIRS) {
    files.push(...walkMarkdown(path.join(root, dir)));
  }
  return files
    .filter((f) => existsSync(f))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
}

export function evaluate(root) {
  const { exemplars, errors } = loadRegistry(root);
  const surfaces = citationText(root);
  const rows = exemplars.map((ex) => {
    const status = exemplarStatus(ex, root);
    const cited = (ex.kind ?? 'file') === 'file' && surfaces.includes(ex.id);
    return { ex, status, cited };
  });
  const fileRows = rows.filter((r) => r.status !== 'link');
  const verified = fileRows.filter((r) => r.status === 'verified');
  const orphans = fileRows.filter((r) => !r.cited);
  const areas = new Set(verified.map((r) => r.ex.area));
  return {
    rows,
    errors,
    verified: verified.length,
    fileTotal: fileRows.length,
    links: rows.length - fileRows.length,
    broken: fileRows.filter((r) => r.status === 'broken').length,
    repoMissing: fileRows.filter((r) => r.status === 'repo-missing').length,
    orphans: orphans.length,
    areasCovered: areas.size,
    areasTotal: AREAS.length,
  };
}

function report(result) {
  const { rows, errors } = result;
  for (const ex of rows) {
    if (ex.status === 'verified' && ex.cited) continue;
    const why =
      ex.status === 'repo-missing'
        ? 'sibling checkout absent - not counted'
        : ex.status === 'link'
          ? 'link exemplar - never counted'
          : !ex.cited
            ? 'ORPHAN - id not cited in AGENTS.md/.agents/context//.agents/skills/'
            : ex.status;
    console.log(`  ${ex.status.padEnd(13)} ${ex.ex.id} (${why})`);
  }
  console.log(
    `exemplars: file=${result.fileTotal} verified=${result.verified} ` +
      `repo-missing=${result.repoMissing} broken=${result.broken} ` +
      `link=${result.links} orphans=${result.orphans} ` +
      `areas=${result.areasCovered}/${result.areasTotal}`,
  );
  for (const error of errors) console.log(`  schema: ${error}`);
}

export function run(root = repoRoot()) {
  const result = evaluate(root);
  report(result);
  const failed =
    result.errors.length > 0 || result.broken > 0 || result.orphans > 0;
  if (failed) {
    console.log(
      'neighbors-as-good-examples: FAIL - fix broken paths, schema, ' +
        'or wire each exemplar id into a citation surface',
    );
    return 1;
  }
  console.log('neighbors-as-good-examples: OK');
  return 0;
}

const invokedAsScript =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedAsScript) process.exit(run());
