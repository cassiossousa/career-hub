---
area: almost-apply-app
paths: apps/almost-apply/
last-reviewed: 7ac48defa582b61ddbb03611389b1f0ecf49a2ad
---

# apps/almost-apply

## Product purpose

Browser extension (WXT + React + TS, MV3 - Chrome AND Firefox build targets via `dev/build/zip:(chrome|firefox)` scripts; outputs land in `.output/<browser>-mv3[-dev]`) that fills employer application wizards - Sólides `/curriculo?vacancyId=` and Greenhouse `job-boards|boards.greenhouse.io` - up to but NEVER including the submit button; the human always presses submit. Backend contract lives in sibling `job-tracker-api` (ADR 0039): `GET /api/apply-runs/{id}/fill-plan`, `POST .../fill-claim`, `POST .../fill-report`, review action `fill_with_extension`; run statuses `awaiting_fill`/`filling`/`filled`.

## Layout

- `entrypoints/` - WXT shells only: `background.ts` (runtime message router `aa:*`, opens `plan.applyUrl` tab on claim), `solides.content.ts` (Sólides content script on `*.vagas.solides.com.br/curriculo*`), `greenhouse.content.ts` (content script on `job-boards|boards.greenhouse.io`, inert unless path contains `/jobs/` and host matches `plan.applyUrl`), `popup/` + `options/` (`main.tsx` + `index.html` only - components live in `src/`).
- `src/PopupApp.tsx`, `src/OptionsApp.tsx` - MUI UIs (`@mui/material` + `@career-hub/ui/theme` via `src/MountRoot.tsx` `createBrandedTheme(systemThemeMode())` + `CssBaseline`). Options page delegates its save/test-connection logic to `src/lib/optionsFlow.ts` (`runSettingsSave` - invalid base URL rejected before saving, origin host-access requested only for valid URLs, permission outcomes map to granted/denied/unavailable; `describeConnectionError` labels fetch failures against the configured base URL).
- `src/lib/` - `api.ts` (settings in `browser.storage.local`, active fill in `browser.storage.session`, API client), `fillEngine.ts` (pure DOM: field extraction, EN+pt-BR canonical-slot matching, safe fill actions), `fillAnswers.ts` (`fillFields` - per-field resolve+fill+report shared by drivers), `aaReport.ts` (`reportFill` - `aa:report` message sender shared by drivers), `optionsFlow.ts` (options-page save/test flow), `types.ts` (wire types), `mountRoot.ts`.
- `src/driver/solides.ts` - Sólides wizard driver: ≤15 pages, per-field fill + report each page, login-wall detection → blocker, never clicks submit-like controls. `src/driver/greenhouse.ts` - Greenhouse single-page driver: settle, fill all extractable fields once, report done; never clicks anything.

## Invariants

- **Never submit.** `SUBMIT_LIKE`/`NEXT_LIKE` regexes in `fillEngine.ts`; `findNextButton` excludes submit-like labels. `mark_submitted` stays a human action in job-tracker.
- `browser.storage.session` is trusted-context only - content scripts go through background `aa:get-active-fill`.
- API config lives in extension storage (options page), not env vars - `.env.example` intentionally empty.
- React is `^19.3.1` nested under this workspace (siblings pin 18.3.1); `@career-hub/ui` peer range is `^18 || ^19`. UI is MUI (`@mui/material` 9.5.0) themed via `createBrandedTheme(systemThemeMode())` in `src/MountRoot.tsx`.
- WXT auto-imports (`defineBackground`, `defineContentScript`) are imported explicitly from `wxt/utils/*` so `tsc -b` doesn't depend on generated `.wxt/`.
- `wxt.config.ts` - manifest MV3; `browser_specific_settings.gecko` holds the Firefox ID only (Chrome warns/ignores it); API origin is user-configured so host access is `optional_host_permissions` + runtime request, permission `storage` only.
- tsconfig is standalone strict (no `.wxt` extends); `.wxt/`+`.output/` are generated, gitignored, eslint/prettier-ignored.

## Gates

- `tsc -b` root reference; ESLint `strictTypeChecked` on `src/`; jscpd covers `src/` only (entrypoint shells exempt, same convention as app `index.html`); knip entry `entrypoints/**`; Jest (added in `da12b93`) runs via `npm test --workspace almost-apply` and `test:cov` (`jest --coverage`, `collectCoverageFrom: src/**`) inside `verify:all` (committed in `a205530`, coverage wiring in `89975e8`) - no numeric floor yet; `check:diff-coverage` enforces 100% patch coverage on changed lines instead. Specs live at `src/**/*.spec.ts`, `testEnvironment: 'node'`, ts-jest transform covers `.ts` only (no `.tsx` specs - test the flow libs, not React components). DOM specs (`fillEngine.spec.ts`, `solides.spec.ts`) opt into jsdom per-file via `/** @jest-environment jsdom */` docblock and share `src/specHelpers.ts` (`installCssEscape`, `mockVisibleRects`) - jscpd covers `src/`, so never duplicate that setup inline. `solides.spec.ts` mocks `wxt/browser` and drives `runSolidesFill` through a mocked multi-page wizard asserting per-page `aa:report` + `done:true`; `greenhouse.spec.ts` covers the single-page fill + login-wall blocker via the shared `specHelpers` fixtures (`makeActiveFill`, `makeFormField`, `driverReports`, `resetDriverSpecDom`); `api.spec.ts` covers settings/active-fill storage and all endpoint client methods with mocked storage+fetch. No Stryker or bundle-budget gate yet. The `job-board-drivers` hill (`.agents/hills/`) requires each loop to add one more validated board driver beyond Sólides with an e2e fill/advance spec - real-board DOM inspection mandatory, never-submit invariant applies to every board.
- prettier+biome disagree on broken-union style - use the `// prettier-ignore` + `// biome-ignore format:` pair (see `facts.ts` precedent).

## Pitfalls

- Sólides wizard DOM is login-gated - `SLOT_PATTERNS` in `fillEngine.ts` is heuristic, expect tuning against the real wizard.
- `check-file` wants `PascalCase.tsx`/`camelCase.ts` under `src/`; MUI 9 dropped system props (`alignItems`, `justifyContent`, `display`) - use `sx`.
- Popup width is fixed via `Box sx={{ width: 480 }}` in `PopupApp` (both configured and setup states).
