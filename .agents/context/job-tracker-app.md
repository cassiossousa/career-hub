---
area: job-tracker-app
paths: apps/job-tracker/
last-reviewed: a6e4e024f89600668d320a21719fffc2a177b87d
---

# apps/job-tracker

## Product purpose

Personal job-application tracker SPA: applications pipeline (saved → applied → screening → interview → offer, plus rejected/withdrawn), job search with filters/presets, resumes, portfolio documents, skills catalog, ingestion runs, and AI-assisted apply flows (apply runs, answer drafts). Backed by the sibling `job-tracker-api` FastAPI service in live mode; fully demo-capable offline via MSW.

## Layout

- `src/features/` — `applications`, `dashboard`, `ingestion`, `jobs`, `portfolio`, `resumes`, `settings`, `skills`.
- `src/services/api/` — dependency-free `apiClient` XHR wrapper; generated OpenAPI types at `src/services/api/generated/openapi.ts` (NEVER hand-edit); `src/services/types/*` re-exports generated component types so contract drift surfaces as `tsc` errors.
- `src/mocks/` — MSW `browser.ts`/`server.ts`/`handlers.ts`/`data.ts` (fabricated demo data).
- `src/store/` — zustand `filterStore`, `uiStore`, `persistedState`.
- `src/app/env.ts` `resolveDataMode()` + `src/app/storage.ts` (sole Web Storage module).
- `contract/openapi.json` — committed copy of the backend's openapi.json.

## Data mode — the safety boundary (read before touching env/API config)

- Dev: demo unless `VITE_MOCK_API=false`. Prod: demo unless `VITE_DATA_MODE=live` AND `VITE_API_URL` AND `VITE_API_KEY` are all set.
- Demo mode: MSW serves fabricated data AND a catch-all fails any unmocked `/api/*` — the real API is unreachable even with env vars set. This is the intended public posture.
- Live mode inlines `VITE_API_KEY` in the public bundle — only safe behind Vercel Deployment Protection → Vercel Authentication → **All Deployments**. NEVER enable on a public deployment; never commit real `VITE_*` values (dashboard env only).

## Gates that bite here

- **`check:api-mocks`** (in `verify:all`): every `apiClient.<method>(<url>)` call site needs a matching MSW handler in `src/mocks/`; dynamic URLs fail. Adding an API call = handler + `data.ts` fixture.
- **Contract sync:** backend API changes → `npm run sync:api-contract --workspace job-tracker` → commit regenerated `contract/openapi.json` + `src/services/api/generated/openapi.ts`. `check:api-contract` verifies freshness (needs sibling checkout or `--from`). Per `multi-part-change`: backend lands first, then sync, then frontend. Enum additions need i18n labels too — `ApplyAnswerSource.TEMPLATE` (deterministic cover-letter draft when no LLM is configured) landed with en/pt-BR `sourceLabels.template`; any new contract enum value must get the same treatment or the review UI renders it raw.
- **Jest-level a11y:** `@career-hub/ui/testkit`'s `expectNoA11yViolations` (axe-core, WCAG 2.x A/AA tags, `color-contrast` disabled under jsdom) is applied to FilterBar/ManualJobForm/ApplicationTable specs — it caught real bugs (MUI `Select` label wiring needed `useId` + `labelId`). e2e axe remains the authoritative contrast check.
- `src/test/` also hosts falsification specs for ROOT `scripts/*.mjs` gates (checkContent/checkSupplyChain/etc.) via `scriptGate.ts` helpers — see `monorepo.md`.
- Strictest tsconfig in the repo: `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` + unused checks.
- Bundle budget 400 kB JS / 20 kB CSS + baseline ratchet; own Jest `global` coverage floor; Stryker core mutation gate.

## Pitfalls

- Generated files (`contract/openapi.json`, `services/api/generated/`) are excluded from lint/knip/jscpd — drift is caught by `check:api-contract`/`tsc`, not style gates.
- MSW handlers must mirror the real API's error envelope and status codes or demo mode hides contract bugs.
- Recent feature thrust (see git log): apply runs — per-field AI answer regeneration, manual-submit review UI, ATS adapters on the backend, deterministic `TEMPLATE` answer source for no-LLM cover-letter drafts. Contract synced (committed): `POST /api/applications/{id}/resume/tailor` (dry-run LLM rewrite preview, persisted separately via PUT `/resume`), `GET .../tailoring` (deterministic guidance suggestions), `GET /api/jobs/duplicates` (likely-duplicate clusters across sources), and `POST /api/match/rank` (bulk job match scoring). The sync expands enums (`JobSource.greenhouse|lever`, `ApplicationEventKind.resume_tailoring`) with en/pt-BR labels and adds `schemaVersion` to resume-document wire types; service hooks (`resumeTailoring.ts`, `useJobDuplicates`, `useRankJobs`) and MSW handlers are committed.
- Feature UI for those endpoints is committed (`a3d5058`): `TailoringSuggestionsCard`/`TailoringSuggestionsContent` (+spec) render tailoring guidance on `ResumeForm`, `DraftPreviewDialog` previews the dry-run rewrite, `JobDuplicates` surfaces duplicate clusters in `JobList`, `MatchPanel`/`JobCard` wire match scoring, and `services/resumePreviewLabels.ts` maps document provenance labels. `src/services/resumePreview.ts` + `ResumePdfViewer` consume `@career-hub/ui/pdf`'s `resumePdfDocumentSchema` (schemaVersion + optional `meta` provenance, ADR 0035).
- Committed (`6d0d5a3`): `StringListEditor` gains an optional `suggestions` prop that swaps the plain `TextField` for a free-solo MUI `Autocomplete` (catalog names filtered to exclude already-committed values); `SkillGroupsEditor` feeds it catalog names from `useSkills()` and committed values are canonicalized via `services/skills.ts` `canonicalSkillName` (normalized `skillNameKey` match, else trimmed input). `AccordionSection` accepts an optional `count` rendered as `(n)`; `PortfolioForm` passes counts for experience/projects.
- In progress (uncommitted, INCOMPLETE — tree does not typecheck): an attempt to drop the portfolio Skills/skill-groups section removed `portfolio.sections.skillGroups` from BOTH locale dictionaries (en + pt-BR), but `src/types/i18n.ts` still declares the key as required (so `dictionaries.ts` fails `Record<Locale, Translation>`), and `PortfolioForm.tsx` still renders `<AccordionSection title={t.skillGroups}>` + `SkillGroupsEditor` (`t.skillGroups` is now `undefined` at runtime). `PortfolioEditor.tsx` still seeds `skillGroups: []`, `mocks/data.ts` still carries the fixture, and `PortfolioEditor.spec` gained a "does not render a Skills section" test plus a preview assertion (`Frontend: React, TypeScript`, no `Backend:` line). `resumeTailoring.spec` refactors error assertions onto the committed `src/test/apiError.ts` `expectApiErrorCode` helper. Finish or revert: remove the type key + form section + editor seed + fixture, or restore the locale keys.
