#!/usr/bin/env node
/**
 * Scaffolds an inert new board driver. Configure its real host and submit
 * boundary only after inspecting the site's DOM.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { planWrites } from './board-scaffold-plan.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = join(SCRIPT_DIR, '..');
const NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

function parseArgs(argv) {
  const args = { name: null, root: DEFAULT_ROOT, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg === '--root') {
      args.root = argv[++i];
      if (!args.root) throw new Error('--root requires a path');
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown argument: ${arg}`);
    } else if (args.name === null) {
      args.name = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }
  return args;
}

function printUsage() {
  console.log(
    'Usage: node scripts/scaffold-board.mjs <kebab-name> [--root <appDir>] [--dry-run]',
  );
}

function validName(name) {
  if (NAME_PATTERN.test(name)) return true;
  console.error(
    `scaffold-board: '${name}' is not a kebab-case name ` +
      '(lowercase letters/digits, single dashes)',
  );
  process.exitCode = 1;
  return false;
}

function boardAlreadyExists(root, name) {
  const boardDir = join(root, 'src', 'boards', name);
  const entrypoint = join(root, 'entrypoints', `${name}.content.ts`);
  if (!existsSync(boardDir) && !existsSync(entrypoint)) return false;
  console.error(`scaffold-board: '${name}' already exists on disk`);
  process.exitCode = 1;
  return true;
}

function printPlan(writes, edits) {
  for (const file of writes) console.log(`would write ${file.path}`);
  for (const file of edits) console.log(`would edit  ${file.path}`);
}

function writePlan(writes, edits) {
  for (const file of writes) {
    mkdirSync(dirname(file.path), { recursive: true });
    writeFileSync(file.path, file.content);
    console.log(`wrote ${file.path}`);
  }
  for (const file of edits) {
    writeFileSync(file.path, file.content);
    console.log(`edited ${file.path}`);
  }
}

function printNextSteps(name) {
  console.log(
    `\nBoard '${name}' scaffolded (inert until configured). Next steps:\n` +
      '  1. Inspect the real board DOM, then fill hosts/pathPattern/defaultSpec\n' +
      '     in src/boards/boundary.ts and matches in entrypoints/' +
      `${name}.content.ts\n` +
      '  2. Replace the BOARD_FORM mock in driver.spec.ts with the observed DOM\n' +
      '  3. Run: npm run check-test --workspace almost-apply && npm run check-types --workspace almost-apply',
  );
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }
  if (!args.name) {
    printUsage();
    process.exitCode = 1;
    return;
  }
  if (!validName(args.name) || boardAlreadyExists(args.root, args.name)) return;

  const { writes, edits } = planWrites(args.root, args.name);
  if (args.dryRun) printPlan(writes, edits);
  else {
    writePlan(writes, edits);
    printNextSteps(args.name);
  }
}

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  main();
}
