import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

// Optional `--root <dir>` or `--root=<dir>` override exists so falsification
// specs can point gates at fixture trees; production runs always use ROOT.
export function resolveRootArg(flag = '--root') {
  const inline = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  if (inline !== undefined) {
    return path.resolve(inline.slice(flag.length + 1));
  }
  const index = process.argv.indexOf(flag);
  return index === -1 ? ROOT : path.resolve(process.argv[index + 1] ?? '.');
}

// argv minus the --root flag and its value, so scripts that parse positional
// args never mistake the fixture path for an app/workspace name.
export function scriptArgs() {
  const args = process.argv.slice(2);
  const kept = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--root') {
      i += 1;
    } else if (!arg.startsWith('--root=')) {
      kept.push(arg);
    }
  }
  return kept;
}
