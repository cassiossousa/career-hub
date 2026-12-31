# AGENTS.md - apps/job-tracker

App-specific rules for the job tracker. Every rule in the root `AGENTS.md` still applies - this file adds job-tracker-only detail. Humans: see `CONTRIBUTING.md` for setup.

## Stack and layout

- Vite + React SPA: `react-router-dom`, `@tanstack/react-query`, `zod`, `zustand`. Mocked API via MSW in demo mode.
- `src/features/` - `applications`, `dashboard`, `ingestion`, `jobs`, `portfolio`, `resumes`, `settings`, `skills`.
- `src/services/api/` - `apiClient` (dependency-free XHR wrapper); every call site must have a matching MSW handler.
- `src/mocks/` - MSW setup: `browser.ts`, `server.ts`, `handlers.ts`, `data.ts` (fabricated demo data).
- `src/store/` - zustand stores (`filterStore`, `uiStore`, `persistedState`).
- `src/app/env.ts` - resolves `dataMode` (`demo` | `live`). `src/app/storage.ts` is the ONLY module allowed to touch Web Storage.
- `e2e/smoke.spec.ts` - Playwright smoke spec. Excluded from Jest.

## Data mode - demo vs live (safety-critical)

`resolveDataMode()` in `src/app/env.ts`:

- **Dev:** demo unless `VITE_MOCK_API=false`.
- **Prod:** demo unless `VITE_DATA_MODE=live` AND `VITE_API_URL` AND `VITE_API_KEY` are all set.

In demo mode MSW serves fabricated data and a catch-all handler fails any unmocked `/api/*` request - the real API is unreachable even if the env vars are set. Live mode is opt-in only, and its `VITE_API_KEY` is inlined in the public bundle - it is only safe behind Vercel Deployment Protection → Vercel Authentication → **All Deployments**. NEVER enable live mode on a public deployment; never commit real `VITE_*` values (dashboard env vars only).

## Gates that matter here

- **`check-api-mocks`** (`scripts/check-api-mocks.mjs`, part of `verify-all`): every `apiClient.<method>(<url>)` call site in `src/` must have a matching MSW handler in `src/mocks/`; dynamic URLs fail the gate. When adding an API call, add the handler AND extend `src/mocks/data.ts`.
- **Coverage:** own `jest.config.cjs` with a package-wide `global` floor; run via `npm run check-coverage --workspace job-tracker`. Raise the floor as coverage improves; never lower it to pass.
- **Bundle budget:** 450 kB JS / 20 kB CSS gzip + `.bundle-baseline.json` delta ratchet (same rules as portfolio - see root `AGENTS.md` DoD).
- **Mutation:** `stryker.config.mjs` + `stryker.core.config.mjs`; `check-mutation-diff` on PRs, `check-mutation-core` for the pure-logic core. Sharding/weights strategy: `docs/mutation-testing.md`.
- **Strictest tsconfig in the repo:** `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` + `noUnusedLocals`/`noUnusedParameters` - portfolio alignment is pending (see `docs/tooling-effectiveness.md`).
- **Architecture:** `check-architecture` (dependency-cruiser) + `architecture.spec.ts`, same as the portfolio.
- **`@/` alias:** same three-way sync rule (`tsconfig` paths → `vite-tsconfig-paths` → Jest `moduleNameMapper`).
- **API contract:** `contract/openapi.json` + `src/services/api/generated/openapi.ts` are generated from the sibling `career-hub-api` repo's committed `openapi.json` - never hand-edit. After the backend changes its API surface, run `npm run check-api-sync --workspace job-tracker` and commit the result; `src/services/types/*` re-exports the generated component types, so drift surfaces as `tsc` errors. `npm run check-api-contract --workspace job-tracker` verifies the committed artifacts are fresh (needs the sibling checkout or pass `--from <path|url>`). The generated file is excluded from eslint/oxlint/biome/jscpd/knip.

## Bug & regression fixes

- When a bug or regression is provably found, write at least one unit test that proves it (fails on the broken code) and guards the fix, then fix the code - a fix without a failing-first test is incomplete. Same rule as root `AGENTS.md`.

## Deployment

- Deploys as its own Vercel project (Root Directory = `apps/job-tracker`). Prod defaults to DEMO mode - that is the intended safe posture for any public URL. Live mode requires the deployment-protection setup described above.

## Frozen surfaces (2026-12 reorientation - no new work)

The real application channel is Sólides + manual/direct applications; everything below stays shipped and functional but gets no new features or refactors unless the user explicitly reopens it: the applications "Hub" CRM tabs (`HubContacts`/`HubInterviews`/`HubOffers`/`HubCoverLetter`/`HubActivity`/`HubOverview*` + their forms), the per-application resume editor + tailoring UI (`ResumeEditor`/`ResumeForm`/`TailoringSuggestions*`/`DraftPreviewDialog`), the portfolio editor, skills group/label CRUD (keep the catalog view - it feeds match + resume derivation), and job extras (`JobDuplicates`, `JobAnnotationsCard`, `salaryRangeOnly`, filter presets). NOT frozen: jobs list/detail + match-gap display, the `/apply` review flow, applications pipeline core (status/notes/follow-ups), facts editor, ingestion dashboard, demo/live safety boundary, all gates.
