# AGENTS.md - packages/ui (@career-hub/ui)

Shared component library consumed by both apps. Every rule in the root `AGENTS.md` still applies - this file adds package-only detail.

## Contract: raw TS source, no build

- `private: true`, unpublished. There is NO build step - consumers import TypeScript source directly through the `exports` map:
  - `@career-hub/ui/theme` → `theme/index.ts`
  - `@career-hub/ui/components` → `components/index.ts`
  - `@career-hub/ui/pdf` → `pdf/index.ts`
  - `@career-hub/ui/content-tokens` → `pdf/contentTokens.ts` (token resolvers only - importing `./pdf` also pulls the zod document schema into the consumer bundle)
  - `@career-hub/ui/testkit` → `testkit/index.ts` (test helpers - consumed by app `architecture.spec.ts` files and ui specs only, never by production app code)
- Do not add a bundler, `dist/` publish pipeline, or changesets - source consumption is the contract. (`dist/`/`coverage/` exist locally as tsc/jest artifacts and are gitignored.)
- `index.ts` barrel files are EXEMPT from `eslint-plugin-no-barrel-files` (scoped override in `eslint.config.ts`) - the exports map points at them.

## Dependencies

- Runtime deps: `@mui/material`, `@emotion/react`, `@emotion/styled`, `flag-icons`. Peer deps: `react`, `react-dom` (`^18.0.0`).
- Rule from root `AGENTS.md`: pin the SAME versions sibling workspaces/root already use; declare only what this package's build or tests touch - do not redeclare root-provided test tooling.

## Gates that matter here

- `tsc -b` project reference from the root solution tsconfig (emits declarations to `dist/` for type-checking; consumers still use source).
- ESLint `strictTypeChecked` + a11y/jsx rules, same as `apps/*/src`.
- **Coverage:** own Jest project (`jest.config.cjs`, jsdom) run via `npm run check-coverage --workspace @career-hub/ui` and inside `verify:all`. Coverage is collected over the directories `testMatch` discovers specs in (`components/`, `pdf/`); `theme/` and `testkit/` (no specs yet) plus `index.ts` barrels are excluded - re-include a directory when it gains specs. The threshold is a single package-wide `global` floor (same shape as the apps' job-tracker config), not per-file floors. Raise the floor as coverage improves - never lower it to pass.
- jscpd clone scanning, knip dead-code analysis, same lint-staged/prettier/oxlint/biome fast gates.
- `check-architecture` (dependency-cruiser over the package tree, cycles forbidden) runs inside `verify-all`/`verify-push`.
- **Mutation:** `stryker.config.mjs` + `stryker.core.config.mjs`; `check-mutation-diff`/`check-mutation-core` delegate to the root `scripts/check-mutation-*.mjs` via the `scripts/mutation-targets.mjs` registry. Scope is `components/` only - the sole directory with Jest specs; extend the registry globs when `theme/`/`testkit/` gain tests.
- App imports go through the `exports` subpaths above - never deep-import internal files (`@career-hub/ui/components/Foo`).
- `npm run check-ui-boundaries` (root gate, also in verify suites + pre-push) enforces the mechanical half of the reuse doctrine: no app-coupled imports here (stores/routers/`@career-hub/*`/`@/` alias, no relative escapes), apps use only the exports subpaths, and `testkit` stays test-only.
- **almost-apply caveat (resolved 2026-12):** it runs React 19 types while siblings use 18. The `GlobalStyles` JSX incompatibility was fixed by rendering print CSS through `@emotion/react`'s `Global` instead of MUI `GlobalStyles` (`PagedResume.tsx`, `ViewerChrome.tsx`); `@career-hub/ui/components` now typechecks under React 19 and almost-apply may import it (jest needs the `\\.svg$` mapper for `FlagIcon` - already in its `jest.config.cjs`).

## Bug & regression fixes

- When a bug or regression is provably found, write at least one unit test that proves it (fails on the broken code) and guards the fix, then fix the code - a fix without a failing-first test is incomplete. Same rule as root `AGENTS.md`.
