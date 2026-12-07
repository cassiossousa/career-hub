// Loads scripts/numeric-suffixes-allowlist.txt - the repo's allowlist for
// career-hub/no-numeric-suffix. One repo-relative path per line, or a
// `dir/` prefix; `#` comments and blank lines ignored.
//
// The file is located by walking up from process.cwd() to the nearest
// ancestor containing scripts/numeric-suffixes-allowlist.txt - ESLint is
// always launched inside the repo, and the walk also covers
// workspace-dir invocations. No match means the allowlist is treated as
// empty: allowlisted names then fail loudly rather than silently passing.

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Linter } from 'eslint';

const ALLOWLIST_RELPATH = path.join(
  'scripts',
  'numeric-suffixes-allowlist.txt',
);

function parseNumericSuffixAllowlist(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

function findAllowlistPath(startDir: string): string | null {
  let dir = path.resolve(startDir);
  for (;;) {
    const candidate = path.join(dir, ALLOWLIST_RELPATH);
    if (existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function loadNumericSuffixAllowlist(): string[] {
  const file = findAllowlistPath(process.cwd());
  if (file === null) return [];
  return parseNumericSuffixAllowlist(readFileSync(file, 'utf8'));
}

// Flat-config fragment wiring the repo allowlist into the plugin's bare
// 'error' - spread it after `careerHubPlugin.configs.recommended`.
export const numericSuffixAllowlist: Linter.Config = {
  files: ['**'],
  rules: {
    'career-hub/no-numeric-suffix': [
      'error',
      { allow: loadNumericSuffixAllowlist() },
    ],
  },
};
