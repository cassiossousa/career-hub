---
area: almost-apply-app
paths: apps/almost-apply/
last-reviewed: 4288676a1dcfeeda5dc14277ebce0782a42134e7
---

# apps/almost-apply

## Product purpose

Browser extension (WXT + React + TS, MV3 - Chrome AND Firefox build targets via `dev/build/zip:(chrome|firefox)` scripts; outputs land in `.output/<browser>-mv3[-dev]`) that fills employer application wizards - Sólides `/curriculo?vacancyId=`, Greenhouse `job-boards|boards.greenhouse.io`, Lever `jobs.lever.co` `/apply`, and Workable `apply.workable.com` `/j/{code}/apply/` - up to but NEVER including the submit button; the human always presses submit. Backend contract lives in sibling `job-tracker-api` (ADR 0039): `GET /api/apply-runs/{id}/fill-plan`, `POST .../fill-claim`, `POST .../fill-report`, review action `fill_with_extension`; run statuses `awaiting_fill`/`filling`/`filled`.

## Layout

- `entrypoints/` - WXT shells only: `background.ts` (runtime message router `aa:*`, opens `plan.applyUrl` tab on claim), `solides.content.ts`, `greenhouse.content.ts`, `lever.content.ts`, `workable.content.ts` (one content script per board; site/path gating lives in the boundary registry, inert unless host+path match `plan.applyUrl`), `popup/` + `options/` (`main.tsx` + `index.html` only - components live in `src/`).
- `src/ui/popup/` + `src/ui/options/` - MUI UIs (`@mui/material` + `@career-hub/ui/theme` via `src/ui/MountRoot.tsx` `createBrandedTheme(systemThemeMode())` + `CssBaseline`); `mountRoot` lives in the same file. Options page delegates its save/test-connection logic to `src/ui/options/optionsFlow.ts` (`runSettingsSave` - invalid base URL rejected before saving, origin host-access requested only for valid URLs, permission outcomes map to granted/denied/unavailable; `describeConnectionError` labels fetch failures against the configured base URL).
- `src/api/` - `types.ts` (wire types), `client.ts` (typed API client), `settings.ts` (settings in `browser.storage.local`), `activeFill.ts` (active fill in `browser.storage.session`).
- `src/boards/` - board-agnostic boundary machinery (`boundary.ts` submit-boundary spec + `authorizePageFill`/`verifyPageBoundary`, `boundaryStore.ts` overrides, `claimGuard.ts` `aa:claim` pre-flight, `runBoundedFill.ts` content-script gate) plus self-registering board dirs: `solides/driver.ts` (Sólides wizard driver: ≤15 pages, per-field fill + report each page, login-wall detection → blocker, never clicks submit-like controls), plus single-page drivers `greenhouse/driver.ts`, `lever/driver.ts`, `workable/driver.ts` (settle, fill all extractable fields once, report done; never clicks anything). All three single-page boards ship e2e specs driving `runBoundedFill` end-to-end via board-specific fixtures (`src/testkit/workableForm.ts`, `greenhouseForm.ts`, `leverForm.ts`) and a shared harness (`src/testkit/boundedFillE2e.ts`, `fillReportAssertions.ts`). Live browser validation uses `live-board-check.mjs` (generalized from `live-workable-check.mjs`; supports workable|greenhouse|lever with headed Chromium + built extension). Committed in `4288676a`: `fill/actions.ts` `typeIntoCombobox` now writes the value into the combobox's inner text input before polling for options - async dropdowns (react-select, Google-Places-backed) need the input event to trigger fetch, so clicking alone wasn't rendering candidates. Poll window raised from ~1s to ~3s (`COMBOBOX_SETTLE_MS` 120→150, `COMBOBOX_MAX_TRIES` 8→20). `greenhouseForm.ts` fixture mirrors real markup (`input.select__input[role=combobox]`) and `installGreenhouseLocationOptions` simulates the async fetch - options appear only on input event, proving type-first ordering. `live-board-check.mjs` now spins a local HTTP capture server to intercept `aa:report` POSTs so filled/missed/blocker outcomes are visible without a real API key, and grants the optional host permission via the extension's options page before seeding settings + activeFill.
- `src/fill/` - pure DOM shared by drivers: `fields.ts` extraction, `slots.ts` EN+pt-BR canonical-slot matching (`rules.json` = byte-mirrored `domain/apply_slot_rules.json` via `scripts/sync-slot-rules.mjs`), `actions.ts` safe fill actions, `navigation.ts` wizard walker (`findNextButton`), `answers.ts` `fillFields` per-field resolve+fill+report, `normalize.ts`.
- `src/messaging/` - `client.ts` (`send` runtime-message helper), `report.ts` (`reportFill` `aa:report` sender shared by drivers).
- `src/testkit/` - `specHelpers.ts` + `fakeIdentity.ts` shared fixtures.

## Board scaffolder

- `npm run new-board -- <kebab-name> [--root <appDir>] [--dry-run]` invokes `scripts/scaffold-board.mjs` (renamed from `new-board.mjs`). It plans/writes an inert driver, spec, and content-script entrypoint, and edits the boundary registry and dispatcher. Anchors are checked so source-shape drift fails instead of silently patching the wrong code.
- The scaffold intentionally starts with no allowed hosts, an empty path pattern, and no submit-boundary spec; its entrypoint host and DOM spec are placeholders. Inspect the real board DOM and configure host/path/boundary/mocks before enabling the driver. This keeps a generated board from filling anything by default.

## Invariants

- **Never submit.** `SUBMIT_LIKE`/`NEXT_LIKE` regexes in `fill/navigation.ts`; `findNextButton` excludes submit-like labels. `mark_submitted` stays a human action in job-tracker.
- `browser.storage.session` is trusted-context only - content scripts go through background `aa:get-active-fill`.
- API config lives in extension storage (options page), not env vars - `.env.example` intentionally empty.
- React is `^19.3.1` nested under this workspace (siblings pin 18.3.1); `@career-hub/ui` peer range is `^18 || ^19`. UI is MUI (`@mui/material` 9.5.0) themed via `createBrandedTheme(systemThemeMode())` in `src/ui/MountRoot.tsx`.
- WXT auto-imports (`defineBackground`, `defineContentScript`) are imported explicitly from `wxt/utils/*` so `tsc -b` doesn't depend on generated `.wxt/`.
- `wxt.config.ts` - manifest MV3; `browser_specific_settings.gecko` holds the Firefox ID only (Chrome warns/ignores it); API origin is user-configured so host access is `optional_host_permissions` + runtime request, permission `storage` only.
- tsconfig is standalone strict (no `.wxt` extends); `.wxt/`+`.output/` are generated, gitignored, eslint/prettier-ignored.

## Gates

- `tsc -b` root reference; ESLint `strictTypeChecked` on `src/`; jscpd covers `src/` only (entrypoint shells exempt, same convention as app `index.html`); knip entry `entrypoints/**` + `live-board-check.mjs` (manual live validation tool, not committed as a spec; generalized from `live-workable-check.mjs` to support workable|greenhouse|lever); Jest (added in `da12b93`) runs via `npm test --workspace almost-apply` and `test-coverage` (`jest --coverage`, `collectCoverageFrom: src/**`) inside `verify-all` (committed in `a205530`, coverage wiring in `89975e8`) - no numeric floor yet; `check-diff-coverage` enforces 100% patch coverage on changed lines instead. Specs live at `src/**/*.spec.{ts,tsx}` (`testMatch` covers both), `testEnvironment: 'node'`, ts-jest transform covers `.ts`/`.tsx`. DOM specs opt into jsdom per-file via `/** @jest-environment jsdom */` docblock and share `src/testkit/specHelpers.ts` (`installCssEscape`, `mockVisibleRects`) - jscpd covers `src/`, so never duplicate that setup inline. Driver specs (`boards/solides/driver.spec.ts`, `boards/greenhouse/driver.spec.ts`, `boards/lever/driver.spec.ts`, `boards/workable/driver.spec.ts`) mock `wxt/browser` and drive the drivers through mocked wizards asserting per-page `aa:report` + `done:true` via the shared `specHelpers`/`fakeIdentity` fixtures (`makeActiveFill`, `makeFormField`, `driverReports`, `resetDriverSpecDom`) plus board-specific fixtures (`workableForm.ts`, `greenhouseForm.ts`, `leverForm.ts`). E2e specs (`boards/greenhouse/e2e.spec.ts`, `boards/lever/e2e.spec.ts`, `boards/workable/e2e.spec.ts`) drive `runBoundedFill` end-to-end via shared `boundedFillE2e.ts`/`fillReportAssertions.ts` harness; `api/api.spec.ts` covers settings/active-fill storage and all endpoint client methods with mocked storage+fetch; `ui/` specs cover the popup/options flows and React components. No Stryker or bundle-budget gate yet. The `job-board-drivers` hill (`.agents/hills/`) requires each loop to add one more validated board driver beyond Sólides with an e2e fill/advance spec that drives `runBoundedFill` end-to-end (not just the driver function) - real-board DOM inspection mandatory, never-submit invariant applies to every board. Workable (loop-3, 2026-12-07) shipped with `driver.spec.ts` + `e2e.spec.ts` + `live-workable-check.mjs` validation; Greenhouse and Lever e2e coverage added in the same loop (commit `0aae248`).
- prettier+biome disagree on broken-union style - use the `// prettier-ignore` + `// biome-ignore format:` pair (see `facts.ts` precedent).

## Pitfalls

- Sólides wizard DOM is login-gated - `SLOT_PATTERNS` in `fill/slots.ts` is heuristic, expect tuning against the real wizard.
- `check-file` wants `PascalCase.tsx`/`camelCase.ts` under `src/`; MUI 9 dropped system props (`alignItems`, `justifyContent`, `display`) - use `sx`.
- Popup width is fixed via `Box sx={{ width: 480 }}` in `PopupApp` (both configured and setup states).
