---
area: job-tracker-app
paths: apps/job-tracker/
last-reviewed: 35dbcdf4863b3f4566c07989bdb048b751681a37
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
- Bundle budget 420 kB JS / 20 kB CSS + baseline ratchet (raised from 400 kB in `79372ef` after the skills-editor feature grew the bundle); own Jest `global` coverage floor; Stryker core mutation gate.

## Pitfalls

- Generated files (`contract/openapi.json`, `services/api/generated/`) are excluded from lint/knip/jscpd — drift is caught by `check:api-contract`/`tsc`, not style gates.
- MSW handlers must mirror the real API's error envelope and status codes or demo mode hides contract bugs.
- Recent feature thrust (see git log): apply runs — per-field AI answer regeneration, manual-submit review UI, ATS adapters on the backend, deterministic `TEMPLATE` answer source for no-LLM cover-letter drafts. Contract synced (committed): `POST /api/applications/{id}/resume/tailor` (dry-run LLM rewrite preview, persisted separately via PUT `/resume`), `GET .../tailoring` (deterministic guidance suggestions), `GET /api/jobs/duplicates` (likely-duplicate clusters across sources), and `POST /api/match/rank` (bulk job match scoring). The sync expands enums (`JobSource.greenhouse|lever`, `ApplicationEventKind.resume_tailoring`) with en/pt-BR labels and adds `schemaVersion` to resume-document wire types; service hooks (`resumeTailoring.ts`, `useJobDuplicates`, `useRankJobs`) and MSW handlers are committed.
- Feature UI for those endpoints is committed (`a3d5058`): `TailoringSuggestionsCard`/`TailoringSuggestionsContent` (+spec) render tailoring guidance on `ResumeForm`, `DraftPreviewDialog` previews the dry-run rewrite, `JobDuplicates` surfaces duplicate clusters in `JobList`, `MatchPanel`/`JobCard` wire match scoring, and `services/resumePreviewLabels.ts` maps document provenance labels. `src/services/resumePreview.ts` + `ResumePdfViewer` consume `@career-hub/ui/pdf`'s `resumePdfDocumentSchema` (schemaVersion + optional `meta` provenance, ADR 0035).
- Committed (`6d0d5a3`): `StringListEditor` gains an optional `suggestions` prop that swaps the plain `TextField` for a free-solo MUI `Autocomplete` (catalog names filtered to exclude already-committed values); `SkillGroupsEditor` feeds it catalog names from `useSkills()` and committed values are canonicalized via `services/skills.ts` `canonicalSkillName` (normalized `skillNameKey` match, else trimmed input). `AccordionSection` accepts an optional `count` rendered as `(n)`; `PortfolioForm` passes counts for experience/projects/languages.
- Skill groups are BACKEND-MANAGED open slugs (committed in `badbdbd`, contract resynced): `Skill.group`, `SkillRowDraft.group`, and `LabelEntry.group` are now plain `string` — the closed `SKILL_CATEGORIES`/`SkillCategory` vocabulary is deleted repo-wide. New endpoints: `GET/POST /api/skill-groups`, `PATCH/DELETE /api/skill-groups/{group}` (lowercase-slug names, 409 on duplicate), `GET /api/skill-group-labels` + `PUT /api/skill-group-labels/{group}`; skill create/patch rejects unknown groups. `GET /api/applications/{id}/resume/skills` returns `SkillsDerivationResponse` (backend-derived groups + `unmatched` tags) — not yet consumed by the frontend.
- `SkillsEditor` is now 3 tabs: `SkillsForm`, `GroupsForm`/`GroupsTable` (create/rename/delete groups via `useSkillGroups` CRUD + `diffGroupRows`/`findDuplicateGroupName`/`isValidSkillGroupName`/`normalizeSkillGroupName` helpers in `services/skills.ts`, batch save invalidates once via `DEFER_INVALIDATION`), and `LabelsForm`/`LabelsTable` driven by dynamic `groupNames` (`toLabelEntries` signature changed). `SkillGroupsEditor` (EntryEditors, still used by `ResumeForm`) sources category options from `useSkillGroups()` and keeps legacy categories present in the value selectable. `portfolio.sections.skillGroups` i18n key deleted; new group-management strings added en/pt-BR. API hooks live in `src/services/api/skills.ts` (`useSkills` pages the bounded list endpoint at 200/page; `SKILLS_QUERY_KEY`/`SKILL_GROUPS_QUERY_KEY`/`SKILL_GROUP_LABELS_QUERY_KEY` exported for invalidation).
- Portfolio skill groups stay CLIENT-DERIVED (committed in `badbdbd`): `services/skills.ts` `derivePortfolioSkillGroups(content, catalog, groupOrder)` collects experience-bullet `skills` tags + project `technologies`, keeps only names resolving against the skills catalog via `skillNameKey`, and orders groups by the catalog `position` (`groupOrder` param from `useSkillGroups()`; groups missing from it sort last by name — deliberately mirroring the backend derivation). `PortfolioForm` gates save/submit until skills AND groups queries resolve and sends `{ ...doc, skillGroups: derivedSkillGroups }` on upsert; a `QueryErrorAlert`+retry covers query failure. `PortfolioContent.skillGroups` remains a persisted field; `PortfolioEditor` still seeds `skillGroups: []`; specs assert no Skills accordion, derived preview output, and unit-cover the helper.
- MSW mirrors the new contract: in-memory `skillGroups` store with slug validation, duplicate→409, unknown→404, unknown-group rejection on skill create/patch, and computed `skillCount`. Pitfall: derivation/grouping now depends on backend group `position` ordering and open slugs — a future contract change to group ordering or the derivation endpoint will require rework here (the frontend copy exists because the portfolio upsert needs groups before the backend derives them).
- MSW `resetMockData()` deep-copies all seeds via JSON round-trip (`freshSeed`) — handlers mutate entities in place (`Object.assign`, field writes), so shallow array copies leaked mutations into shared seed objects across tests. Keep that deep copy if seed shapes change (JSON-safe only: no Dates/Maps).
- In progress (uncommitted at review time): `ResumeEditor.seedDocumentFromPortfolio` now prefers portfolio `content.summary` over `basics.headline` and maps `content.languages` through `toPortfolioLanguage` (newly exported from `services/resumePreview.ts`), so seeded resume documents carry languages instead of `[]`. `skills.spec.ts` gained a `skill groups api` suite exercising `useSkillGroups`/`useCreateSkillGroup`/rename/delete against MSW. Knip cleanup unexported `humanizeSkillGroupName`, `SKILL_GROUP_NAME_PATTERN`/`MAX_LENGTH`, `JOB_DUPLICATES_QUERY_KEY`, and `types/tailoring.ts` `TailoringGuard`; `EntryEditors`/`ApplicationPipeline`/`ResumeEditor` specs were adjusted for accessible-name queries and multi-language fields.
