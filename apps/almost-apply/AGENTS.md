# AGENTS.md - apps/almost-apply

App-specific rules for the Almost Apply browser extension. Every rule in the root `AGENTS.md` still applies - this file adds extension-only detail.

## What it is

Firefox MV3 extension (WXT + React + TS) that drives the user's real logged-in browser through employer application wizards - Sólides `/curriculo?vacancyId=` first - filling every page and **stopping before the submit button**. The human always presses submit. It talks to the sibling `job-tracker-api` (`/api/apply-runs/{id}/fill-plan|fill-claim|fill-report`, review action `fill_with_extension`; backend ADR 0039) using an API key configured on the options page and stored in `browser.storage.local` - never committed, never in env vars.

## Stack and layout

- `entrypoints/` - WXT entry shells only: `background.ts` (message router + tab opening), `solides.content.ts` + `greenhouse.content.ts` (per-board content scripts - the `.content` suffix is required for WXT to register them), `popup/` + `options/` (`main.tsx` + `index.html` + `style.css` each). Real components live in `src/` (`PopupApp.tsx`, `OptionsApp.tsx`) - keep entrypoints thin.
- `src/lib/` - `api.ts` (settings/active-fill storage + API client), `fillEngine.ts` (pure DOM logic: field extraction, canonical-slot matching EN+pt-BR, safe fill actions), `types.ts` (wire types mirroring the backend contract), `mountRoot.ts`.
- `src/driver/solides.ts` - the wizard driver: walks ≤15 pages, fills matched fields, reports per-field outcomes, detects login walls, **never clicks submit-like controls** (`SUBMIT_LIKE`/`NEXT_LIKE` in `fillEngine.ts`).

## Hard rules

- **NEVER submit.** `findNextButton` excludes submit-like labels; do not add code paths that click them. `mark_submitted` stays a human action in the job-tracker UI.
- **Submit boundary or nothing.** Every autofill action requires a `FillPermit` minted by `authorizePageFill` only after the site's `SubmitBoundarySpec` verifies on the page (`src/lib/boundary.ts`). A site with no effective spec - no compiled default and no `almostApply.boundaries` override - is hard-blocked at all three layers: `aa:claim` pre-flight (`claimGuard.ts`), the content-script gate (`runBoundedFill.ts`), and the fill primitives (`fillField` returns `'blocked'` with zero DOM writes). Never add a fill/click path that bypasses the permit, and never weaken `verifyPageBoundary` to make a failing page pass - a false block is the safe direction.
- **NEVER fill social-profile links.** Instagram/Facebook (and lookalikes) are hard-denied in `matchSlot` (`NEVER_FILL` in `fillEngine.ts`) - the human decides whether to share them. Do not add slot patterns that could resolve them.
- The Sólides wizard DOM is login-gated - slot matching in `fillEngine.ts` is heuristic and may need tuning against the real wizard. Keep `matchSlot` patterns data-driven (the `SLOT_PATTERNS` table) rather than hardcoding selectors.
- `browser.storage.session` is trusted-context only - content scripts must route through the background (`aa:get-active-fill` message), never read it directly.
- API config lives in extension storage, NOT `.env`/`import.meta.env` - `check:env` expects an empty `.env.example`.

## Gates that matter here

- `tsc -b` project reference from the root solution tsconfig - standalone strict tsconfig (no `.wxt/` dependency; WXT auto-imports like `defineBackground`/`defineContentScript` are imported explicitly from `wxt/utils/*`).
- ESLint `strictTypeChecked` + all shared rules apply to `apps/almost-apply/src` (entrypoints are outside the typed glob but still get oxlint/biome/prettier).
- `check:clones` (jscpd) covers `apps/almost-apply/src` - UI shells in `entrypoints/` are exempt by convention (same as app `index.html` elsewhere).
- knip entry: `entrypoints/**/*.{ts,tsx}` (see `knip.json`).
- Jest specs exist (`src/**/*.spec.ts`, 62 tests) but there is still no coverage floor, Stryker, or bundle-budget gate; DOM specs use per-file `/** @jest-environment jsdom */` docblocks and share `src/specHelpers.ts`.

## Commands

- `npm run dev:firefox --workspace almost-apply` - WXT dev.
- `npm run build:firefox --workspace almost-apply` - production build to `.output/firefox-mv3` (gitignored, with `.wxt/`).
- `npm run compile --workspace almost-apply` - `tsc --noEmit`.
- Load `.output/firefox-mv3` via `about:debugging` → This Firefox → Load Temporary Add-on.

## Pitfalls

- `.wxt/` and `.output/` are generated/gitignored and eslint-ignored - do not hand-edit or commit them.
- WXT postinstall (`wxt prepare`) regenerates `.wxt/` on `npm install`.
- React is `^19.3.1` (nested under this workspace; siblings stay on 18.3.1) - `@career-hub/ui` peer range was widened to `^18 || ^19` to allow it. UI is MUI (`@mui/material` 9.5.0) themed via `createBrandedTheme(systemThemeMode())` in `src/MountRoot.tsx`.
- No `@/` alias - imports are relative (`./lib/...`, `../lib/...`); entrypoints live outside `src/` so the alias wouldn't cover them anyway.
