# AGENTS.md - packages/i18n (@career-hub/i18n)

Owns everything locale-related for the monorepo: the React TranslationProvider + useTranslation both apps mount via a module-level config, CLDR plural resolution, and the jest contract helpers that keep en/pt-BR dictionaries in sync. Root `AGENTS.md` rules apply in full; the notes below cover only what is specific to this package.

## Source-consumption contract

Like `packages/ui`, this package ships no build output - it is `private`, unpublished, and consumed as raw TypeScript through the `exports` map (`.` → `index.ts`, `./testkit` → `testkit.ts`). Never add a bundler, publish pipeline, or changesets; `dist/`/`coverage/` are local tsc/jest artifacts only. `index.ts` is an exempt re-export barrel (same `eslint.config.ts` override as the ui barrels).

## Pluralization

- `PluralMessage` (`plural.ts`) is the only sanctioned way to express count-dependent strings: `{ zero?, one?, two?, few?, many?, other }` keyed by CLDR category, `other` required. `resolvePlural(message, count, locale)` selects via `Intl.PluralRules`; an explicit `zero` wins for `count === 0` (i18next-style override). Missing categories fall back to `other`.
- Dictionary entries that need plurals are typed `PluralMessage` in the app's `Translation` interface; en and pt-BR must declare the SAME category keys (enforced by `describeLocaleContract` in `testkit.ts`). Never hand-roll `count === 1 ? ... : ...` in components.

## Dependencies

- Runtime: none. Peer deps: `react`, `react-dom` (`^18.0.0 || ^19.0.0` - provider is the only React consumer).
- Pin the SAME versions sibling workspaces/root already use.

## Gates that matter here

- `tsc -b` project reference from the root solution tsconfig.
- ESLint `strictTypeChecked` + shared rules apply (covered by the `packages/*` globs in `eslint.config.ts`).
- Jest via `npm run check-test --workspace @career-hub/i18n`; coverage via `npm run check-coverage --workspace @career-hub/i18n`. Coverage floor is package-wide `global` in `jest.config.cjs` - raise it as coverage improves, never lower it to pass.
- jscpd clone scanning covers `packages/i18n` (root `check:clones`); knip dead-code analysis covers the workspace.
- `check-architecture` (dependency-cruiser over the package tree, cycles forbidden) runs inside `verify-all`/`verify-push`.
- No Stryker/mutation coverage yet - `apps/almost-apply` DOES have `stryker.core.config.mjs` (break 50) + a `scripts/mutation-targets.mjs` registry entry, so i18n is the remaining gap; extend the registry when this package gains mutation-worthy logic.

## Bug & regression fixes

- When a bug or regression is provably found, write at least one unit test that proves it (fails on the broken code) and guards the fix, then fix the code - a fix without a failing-first test is incomplete.
