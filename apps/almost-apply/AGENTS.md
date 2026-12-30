# AGENTS.md - apps/almost-apply

App-specific rules for the Almost Apply browser extension. Every rule in the root `AGENTS.md` still applies - this file adds extension-only detail.

## What it is

Firefox MV3 extension (WXT + React + TS) that drives the user's real logged-in browser through employer application wizards - Sólides `/curriculo?vacancyId=` first - filling every page and **stopping before the submit button**. The human always presses submit. It talks to the sibling `career-hub-api` (`/api/apply-runs/{id}/fill-plan|fill-claim|fill-report`, review action `fill_with_extension`; backend ADR 0039) using an API key configured on the options page and stored in `browser.storage.local` - never committed, never in env vars.

## Stack and layout

- `entrypoints/` - WXT entry shells only: `background.ts` (message router + tab opening), one `<board>.content.ts` per board (`solides`, `greenhouse`, `lever`, `workable`, `ashby` - the `.content` suffix is required for WXT to register them), `popup/` + `options/` (`main.tsx` + `index.html` + `style.css` each). Real components live in `src/ui/` - keep entrypoints thin.
- `src/agent/` - the local-agent surface: `browserShim.ts` (wxt/browser stand-in for the Playwright page) + `fillEntry.ts` (bundle entry that installs `window.almostApplyStartFill` and auto-runs the bounded fill). `scripts/build-agent-bundle.mjs` bundles this entry - and the unchanged fill engine it pulls in - to `.output/agent-fill.iife.js` for `apps/apply-agent`.
- `src/api/` - wire types mirroring the backend contract (`types.ts`), the typed API client (`client.ts`), extension settings storage (`settings.ts`), active-fill session storage (`activeFill.ts`).
- `src/boards/` - board-agnostic fill boundary (`boundary.ts`, `boundaryStore.ts`, `claimGuard.ts`, `runBoundedFill.ts`) plus one self-registering dir per board (`solides/`, `greenhouse/`, `lever/`, `workable/`, `ashby/`) holding `driver.ts` + spec. New boards are scaffolded by `scripts/scaffold-board.mjs`.
- `src/fill/` - pure DOM logic shared by all drivers: field extraction (`fields.ts`), canonical-slot matching EN+pt-BR (`slots.ts` + `rules.json` synced from career-hub-api by `scripts/sync-slot-rules.mjs`), safe fill actions (`actions.ts`), wizard navigation (`navigation.ts`), answer resolution (`answers.ts`), text normalization (`normalize.ts`).
- `src/messaging/` - `client.ts` (`send` runtime-message helper) and `report.ts` (`aa:report` sender shared by drivers).
- `src/testkit/` - shared spec fixtures (`specHelpers.ts`, `fakeIdentity.ts`).
- `src/ui/` - the `popup/` + `options/` surfaces; entrypoints mount via `@career-hub/ui/components` `mountAppRoot` + `ThemeProviders`.
- `src/boards/solides/driver.ts` - the Sólides wizard driver: walks ≤15 pages, fills matched fields, reports per-field outcomes, detects login walls, **never clicks submit-like controls** (`SUBMIT_LIKE`/`NEXT_LIKE` in `fill/navigation.ts`).

## Hard rules

- **NEVER submit.** `findNextButton` excludes submit-like labels; do not add code paths that click them. `mark_submitted` stays a human action in the job-tracker UI.
- **Submit boundary or nothing.** Every autofill action requires a `FillPermit` minted by `authorizePageFill` only after the site's `SubmitBoundarySpec` verifies on the page (`src/boards/boundary.ts`). A site with no effective spec - no compiled default and no `almostApply.boundaries` override - is hard-blocked at all three layers: `aa:claim` pre-flight (`claimGuard.ts`), the content-script gate (`runBoundedFill.ts`), and the fill primitives (`fillField` returns `'blocked'` with zero DOM writes). Never add a fill/click path that bypasses the permit, and never weaken `verifyPageBoundary` to make a failing page pass - a false block is the safe direction.
- **NEVER fill social-profile links.** Instagram/Facebook (and lookalikes) are hard-denied in `matchSlot` (`NEVER_FILL` in `fill/slots.ts`) - the human decides whether to share them. Do not add slot patterns that could resolve them.
- The Sólides wizard DOM is login-gated - slot matching in `fill/slots.ts` is heuristic and may need tuning against the real wizard. Keep `matchSlot` patterns data-driven (the `SLOT_PATTERNS` table) rather than hardcoding selectors.
- `browser.storage.session` is trusted-context only - content scripts must route through the background (`aa:get-active-fill` message), never read it directly.
- API config lives in extension storage, NOT `.env`/`import.meta.env` - `check-environment-variables` expects an empty `.env.example`.

## Gates that matter here

- `tsc -b` project reference from the root solution tsconfig - standalone strict tsconfig (no `.wxt/` dependency; WXT auto-imports like `defineBackground`/`defineContentScript` are imported explicitly from `wxt/utils/*`).
- ESLint `strictTypeChecked` + all shared rules apply to `apps/almost-apply/src` (entrypoints are outside the typed glob but still get oxlint/biome/prettier).
- `check-duplicate-code` (jscpd) covers `apps/almost-apply/src` - UI shells in `entrypoints/` are exempt by convention (same as app `index.html` elsewhere).
- **Architecture:** `check-architecture` (dependency-cruiser over `entrypoints` + `src`, cycles forbidden) and `src/architecture.spec.ts` (engine dirs `api`/`boards`/`fill`/`messaging` never import `ui/`; `ui/` never imports `fill/`).
- knip entry: `entrypoints/**/*.{ts,tsx}` (see `knip.json`).
- Jest specs exist (`src/**/*.spec.{ts,tsx}`, 252 tests) but there is still no coverage floor or bundle-budget gate; DOM specs use per-file `/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */` docblocks (the Stryker-aware env is required for `coverageAnalysis: 'perTest'` - a plain `jsdom` docblock bypasses the runner's coverage wrapper and fails the mutation dry-run) and share `src/testkit/specHelpers.ts`.
- **Mutation:** `stryker.config.mjs` + `stryker.core.config.mjs`; `check-mutation-diff`/`check-mutation-core` delegate to the root `scripts/check-mutation-*.mjs` via the `scripts/mutation-targets.mjs` registry. Core scope is the pure-logic dirs (`src/api`, `src/boards`, `src/fill`, `src/messaging`) - `src/ui` components and `src/testkit` fixtures stay out, same convention as the apps' `features/`.

## Commands

- `npm run scaffold-board --workspace almost-apply -- <kebab-name> [--dry-run]` - scaffold an inert board slice.
- `npm run dev-firefox --workspace almost-apply` - WXT dev.
- `npm run build-firefox --workspace almost-apply` - production build to `.output/firefox-mv3` (gitignored, with `.wxt/`).
- `npm run check-types --workspace almost-apply` - `tsc --noEmit`.
- Load `.output/firefox-mv3` via `about:debugging` → This Firefox → Load Temporary Add-on.

## Pitfalls

- `.wxt/` and `.output/` are generated/gitignored and eslint-ignored - do not hand-edit or commit them.
- WXT postinstall (`wxt prepare`) regenerates `.wxt/` on `npm install`.
- React is `^19.3.1` (nested under this workspace; siblings stay on 18.3.1) - `@career-hub/ui` peer range is `^18 || ^19` and `@career-hub/ui/components` typechecks under React 19 (print CSS renders via `@emotion/react` `Global`, not MUI `GlobalStyles`). Jest maps `\\.svg$` to `src/testkit/svgMock.ts` for `FlagIcon`. UI is MUI (`@mui/material` 9.5.0) themed via `createBrandedTheme(systemThemeMode())` inside each UI entrypoint.
- No `@/` alias - imports are relative (`./api/...`, `../fill/...`); entrypoints live outside `src/` so the alias wouldn't cover them anyway.

## Frozen surfaces (2026-12 reorientation - no new work)

Sólides is the only active application channel. The non-Sólides drivers (`greenhouse`, `lever`, `workable`, `ashby`), their `.content.ts` entrypoints, and `scripts/scaffold-board.mjs` are frozen - still registered in `SITE_REGISTRY` and functional (toggleable back on by simply using them), but no new boards, drivers, or features unless the user explicitly reopens them. The `job-board-drivers` hill is retired. The never-submit and submit-boundary invariants below apply to every board, frozen or not.
