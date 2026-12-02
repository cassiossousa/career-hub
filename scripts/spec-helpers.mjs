// Shared scaffolding for scripts/*.spec.mjs gate tests: tmp fixture trees
// and spawnSync invocation of the script under test.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from './repo-root.mjs';

export { ROOT };

export function makeTmpRoot(prefix, files = {}) {
  const root = mkdtempSync(path.join(tmpdir(), prefix));
  writeTree(root, files);
  return root;
}

export function writeTree(root, files) {
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}

export function runScript(root, scriptRelPath, extraArgs = []) {
  return spawnSync(
    process.execPath,
    [path.join(ROOT, scriptRelPath), '--root', root, ...extraArgs],
    { encoding: 'utf8' },
  );
}
