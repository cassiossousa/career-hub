---
area: i18n-package
paths: packages/i18n/
last-reviewed: a484c5f08988f3d32d59bc4b2b45f3856ee251d4
---

# packages/i18n (@career-hub/i18n)

## Product purpose

Shared internationalization layer for both apps (en + pt-BR dictionaries live in each app's `src/i18n/locales/`). Extracted from `packages/ui` so the design-system package stays component/theme-only. Consumers: `apps/job-tracker`, `apps/professional-portfolio` (each mounts `TranslationProvider` with a module-level `TranslationProviderConfig` in `src/i18n/Provider.tsx`).

## Contract: raw TS source, no build

Private unpublished package (`0.0.1`, pinned exactly). No bundler/publish pipeline - apps import TS source via `exports`:

- `@career-hub/i18n` → `index.ts` - `TranslationProvider` (generic over the app's `Translation` type via its `config` prop; exposes `{ locale, messages, onLocaleChange }` through `useTranslation<TMessages>()`), plus plural helpers.
- `@career-hub/i18n/testkit` → `testkit.ts` - `describeLocaleContract(en, ptBR)` + `flattenLeaves` jest contract helpers used ONLY by app `dictionaries.spec.ts` files (en/pt-BR key-set, non-empty, and `{placeholder}` parity), plus `BANNED_TYPOGRAPHY` regex (AI-typography giveaway detection - em/en dashes, ellipsis, curly quotes; plain "-" and straight quotes only). Never imported by production code.

## Pluralization

- `PluralMessage` = `{ zero?, one?, two?, few?, many?, other }` keyed by CLDR category (`other` required). `resolvePlural(message, count, locale)` picks via `Intl.PluralRules`; explicit `zero` wins for `count === 0` (i18next-style override); missing category → `other`.
- App `Translation` interface types plural leaves as `PluralMessage` (import type from `@career-hub/i18n`); en and pt-BR must declare the SAME category keys - `describeLocaleContract` flattens leaves and enforces identical key sets + placeholder tokens per leaf.
- Call sites compose `interpolate(resolvePlural(msg, count, locale), { count: String(count), ... })` with the app's own `src/i18n/interpolate.ts`. Never hand-roll `count === 1 ?` in components.
- First users (job-tracker): `match.requirementsMet`, `applications.quietDays`, `applications.selectedCount`, `applications.bulkAdvanceLabel`.

## Gates

- `tsc -b` project reference from root tsconfig; ESLint via `packages/*` globs; own Jest project (`jest.config.cjs`, jsdom, `*.spec.{ts,tsx}`) run via `npm run check-test[:cov] --workspace @career-hub/i18n` inside `verify-all` - global floor branches 80 / functions|lines|statements 90, with `testkit.ts` and `index.ts` excluded from coverage collection.
- jscpd scans `packages/i18n` (root `check-duplicate-code` args) and `test-changed.mjs` maps the prefix to its jest config. `knip.json` `workspaces` has no `packages/i18n` entry - confirm `check-dead-code` actually covers it before relying on it.
- No Stryker/mutation coverage yet - almost-apply DOES have `stryker.core.config.mjs` (break 50) + a `scripts/mutation-targets.mjs` registry entry, so this package is the remaining gap; extend the registry when i18n gains mutation-worthy logic.

## Pitfalls

- `UiLocale` is hardcoded `'en' | 'pt-BR'` with `isUiLocale` guard - adding a locale means updating the provider AND every app's `LOCALES`.
- `syncDocumentLang` option exists for apps that want `<html lang>` synced (job-tracker passes it; portfolio doesn't).
- The provider is a single module-level context; per-app message types are erased to `never` at the boundary and restored by the `useTranslation<TMessages>()` generic - apps re-export a thin typed wrapper from `src/i18n/Provider.tsx` (biome `noComponentHookFactories` bans the old per-app factory shape).
- In specs, import `act` from `react`, NOT `@testing-library/react` - RTL's re-export resolves to the deprecated `react-dom/test-utils` typing and trips `@typescript-eslint/no-deprecated` (`ad70693`).

## Exemplars

Curated good-example files for this area live in `.agents/exemplars/index.json` (neighbors-as-good-examples hill; `node .agents/exemplars/verify.mjs` enforces resolution + citation). Relevant ids: `i18n/plural-helpers` (CLDR plural resolution shared by both app dictionaries), `i18n/translation-provider` (provider factory inverting the dictionary dependency), `i18n/locale-contract-testkit` (shared dictionary contract keeping en/pt-BR in sync), `i18n/provider-spec` (provider spec via injected storage/dictionary config - no real localStorage).
