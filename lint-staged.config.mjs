import { chunkFiles } from './scripts/chunk-files.mjs';

const codeFiles = ['*.{js,jsx,ts,tsx,mjs,cjs}'];
const styleFiles = ['*.css'];
const docFiles = ['*.{json,jsonc,html,md,mdx,yml,yaml}'];

// Paths already excluded from the fast tools (.oxlintrc.json ignorePatterns,
// biome.json includes) - handing them over makes oxlint/biome exit nonzero
// with "no files found" and blocks committing generated contract artifacts.
const TOOL_IGNORED = ['src/services/api/generated/'];
const lintable = (files) =>
  files.filter((file) => !TOOL_IGNORED.some((p) => file.includes(p)));

export default {
  [codeFiles[0]]: (files) => {
    const targets = lintable(files);
    if (targets.length === 0) return [];
    return [
      ...chunkFiles(targets).map(
        (chunk) =>
          `oxlint --fix --deny-warnings -D correctness -D suspicious ${chunk.join(' ')}`,
      ),
      // Typed ESLint (strictTypeChecked) costs ~30s per invocation - it stays in
      // `npm run check-lint` / CI. Pre-commit keeps only fast tools (industry-standard
      // hooks-autofix, CI-enforces model).
      ...chunkFiles(targets).map(
        (chunk) => `biome check --write ${chunk.join(' ')}`,
      ),
      ...chunkFiles(targets).map(
        (chunk) => `prettier --write ${chunk.join(' ')}`,
      ),
      ...chunkFiles(targets).map((chunk) => `secretlint ${chunk.join(' ')}`),
    ];
  },
  [styleFiles[0]]: (files) => [
    ...chunkFiles(files).map(
      (chunk) => `biome check --write ${chunk.join(' ')}`,
    ),
    ...chunkFiles(files).map((chunk) => `prettier --write ${chunk.join(' ')}`),
  ],
  [docFiles[0]]: (files) => [
    ...chunkFiles(files).map((chunk) => `prettier --write ${chunk.join(' ')}`),
    ...chunkFiles(files).map((chunk) => `secretlint ${chunk.join(' ')}`),
  ],
  '*.env*': (files) =>
    chunkFiles(files).map((chunk) => `secretlint ${chunk.join(' ')}`),
};
