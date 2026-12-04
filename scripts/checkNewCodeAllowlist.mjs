// Allowlist parsing for check-new-code-tests.mjs.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ALLOWLIST_NAME = '.regression-gate-allowlist.json';
const ALLOWLIST_SCOPES = ['diff-coverage', 'test-mapping'];

export function allowlistMatches(target, entryPath) {
  return (
    entryPath === target ||
    (entryPath.endsWith('/') && target.startsWith(entryPath))
  );
}

export function allowlistEntryAppliesTo(entry, scope) {
  return entry.scope === undefined || entry.scope === scope;
}

// Returns { entries, errors }; errors are human-readable gate failures.
export function parseAllowlist(root, allowlistPath = null) {
  const file = allowlistPath ?? path.join(root, ALLOWLIST_NAME);
  if (!existsSync(file)) return { entries: [], errors: [] };
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { entries: [], errors: [`${ALLOWLIST_NAME}: invalid JSON`] };
  }
  if (!Array.isArray(data)) {
    return { entries: [], errors: [`${ALLOWLIST_NAME}: must be a JSON array`] };
  }
  const entries = [];
  const errors = [];
  data.forEach((item, index) => {
    const result = allowlistEntry(item, index);
    if ('error' in result) {
      errors.push(result.error);
      return;
    }
    entries.push(result.entry);
  });
  return { entries, errors };
}

function allowlistEntryError(index) {
  return `${ALLOWLIST_NAME}: entry ${index} needs non-empty "path" and "reason"`;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function allowlistEntry(item, index) {
  if (item === null || typeof item !== 'object') {
    return { error: allowlistEntryError(index) };
  }
  const entryPath = item.path;
  const reason = item.reason;
  if (!isNonEmptyString(entryPath) || !isNonEmptyString(reason)) {
    return { error: allowlistEntryError(index) };
  }
  if (item.scope !== undefined && !ALLOWLIST_SCOPES.includes(item.scope)) {
    return {
      error: `${ALLOWLIST_NAME}: entry ${index} has invalid "scope" (expected "diff-coverage" or "test-mapping")`,
    };
  }
  const entry = { path: entryPath.trim(), reason: reason.trim() };
  if (item.scope !== undefined) entry.scope = item.scope;
  return { entry };
}
