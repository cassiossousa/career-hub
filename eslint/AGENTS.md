# @career-hub/eslint-plugin

The local ESLint plugin workspace. Root `AGENTS.md` rules apply in full;
this file covers only what is specific to the package.

## Contract: raw TS source, no build

`private: true`, unpublished - same consumption contract as `packages/ui`:
consumers import TypeScript source through the `exports` map (`.` →
`index.ts`). No bundler, no publish pipeline, no changesets; `dist/` is a
local tsc artifact only.

## Shape

- `index.ts` - default-exported plugin object (`meta`, `rules`,
  `configs.recommended`). `recommended` is a self-contained array of flat
  config objects: it registers `env-example` and `career-hub` inside its
  own scoped blocks, so consumers only spread it - no global `plugins`
  entry needed. This intentionally deviates from the "register every plugin
  globally" convention in root `AGENTS.md`: that convention exists so
  `eslint-disable` directives resolve everywhere, and suppression comments
  are banned repo-wide by `career-hub/no-lint-suppressions` itself.
- `rules/<kebab-name>.ts` - one file per rule, default-exported
  `Rule.RuleModule`. Rule ids are `career-hub/<kebab-name>`.
- `rules/<kebab-name>.spec.ts` - jest specs driving `Linter.verify`
  directly (RuleTester couples to a test framework; `Linter` keeps the
  specs jest-native).
- `stub-parser.ts` - empty-`Program` parser for files ESLint cannot
  parse. The `recommended` config attaches it to every non-JS linted
  file so parser-agnostic rules (filename checks) cover the whole tree;
  content rules never match those files and `max-lines` is off for them.

## Rules

- `no-long-conditional-chains` - flags maximal `||` chains over `maxOperands`
  flattened operands (default 5). `&&`/`??` bound the chain; parens are
  flattened by the parser. `maxOperands` is a rule option, so consumers
  can tighten it per `files` scope.
- `no-lint-suppressions` - bans suppression comments (`eslint-disable`,
  `@ts-ignore`, `biome-ignore`, ...) over AST comments, so strings can't
  false-positive. Options `allow` (drop built-in patterns by name) and
  `extra` (add literal substrings) tune the banned set per scope.
- `no-numeric-suffix` - flags any path segment (file or directory) whose
  dot-separated parts end in digits: `jobsBatch1.ts`, `v2/`,
  `data.2024.json` all fail. Options `allow` (repo-relative paths or
  `dir/` prefixes) and `allowPatterns` (regexes exempting parts like
  `^v\d+$`) tune exemptions per scope. Parser-agnostic: runs on
  `Program` and never touches the AST, which is why the stub parser
  exists.

The env-example scope inside `configs.recommended` wires
`eslint-plugin-env-example` (undeclared env reads); the reverse direction
stays with `scripts/check-environment-variables.mjs`.

## Dependencies

- `eslint-plugin-env-example`, `eslint`, jest/ts-jest/typescript are all
  devDependencies pinned to root versions - NOT peers/`dependencies`:
  workspace peer deps install as production deps and would drag eslint's
  tree into `check-production-dependencies` (`npm audit --omit=dev`).

## Gates that matter here

- `tsc -b` project reference from the root solution tsconfig.
- ESLint lints this dir via the `eslint` entry in
  `TOOLING_LINT_TARGETS` (`repo-tooling` scope) - it is NOT under
  `strictTypeChecked`/`APP_SOURCE_FILES`; `tsc -b` is the type gate.
- Jest via `npm run check-test --workspace @career-hub/eslint-plugin`;
  coverage floor is package-wide `global` in `jest.config.cjs`.
- jscpd clone scanning covers `eslint/`; knip covers the workspace.
- Spec wiring through the real flat config lives in
  `apps/job-tracker/src/test/eslintLocalRules.spec.ts` (`eslint --stdin`
  probes) - keep it when adding rules.

## Adding a rule

1. `rules/<kebab-name>.ts` default-exporting a `Rule.RuleModule`.
2. Register it in `index.ts` `rules` and `configs.recommended` scope.
3. `rules/<kebab-name>.spec.ts` with valid/invalid `Linter.verify` cases.
4. Doc page under `docs/rules/` - error and non-error examples, options,
   and what the rule cannot see.
