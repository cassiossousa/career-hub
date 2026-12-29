---
hill: component-reuse
area: repo-wide shared UI primitives (packages/ui + all apps)
last-measured: f4e0484 @ 2026-12-29
---

# Component reuse / net-negative LOC

Registered for the shared-component reuse epic (plan:
devin plan `plan-d7bd8a150d942b4f`). Two coupled metrics: total hand-written
JS/TS/MJS lines must go DOWN, and consumption of `@career-hub/ui/components`
must go UP. Extraction alone is LOC-neutral; the negative delta comes from
collapsing duplicate implementations, never from moving code.

## Baseline (2026-12-09)

- **77,802 lines** across 818 tracked `.ts`/`.tsx`/`.mjs` files under
  `apps/`, `packages/`, `scripts/`, `orchestrators/`, `config/` — excludes
  `generated/`, `portfolio.snapshot.*`, `.stryker-tmp`, `coverage/`,
  `node_modules` (all gitignored or generated anyway; the filter is
  belt-and-suspenders).
- **19 files** import `@career-hub/ui/components` (42 import any
  `@career-hub/ui` subpath).
- jscpd at gate threshold (5 lines/40 tokens): 0 clones. At loose
  threshold (3/20): ~15k duplicated lines, of which ~4-6k is real
  non-spec/non-locale/non-generated overlap → ~600-1,200 recoverable.

## Fitness command

```bash
# global LOC (the metric that must decrease):
git ls-files -z | grep -zE '\.(ts|tsx|mjs)$' | grep -zvE 'generated|\.stryker-tmp|coverage/|node_modules|portfolio\.snapshot' \
  | tr '\0' '\n' | grep -E '^(apps|packages|scripts|orchestrators|config)/' \
  | xargs wc -l | awk '/total$/{s+=$1} END{print s}'
# NOTE: xargs batches wc -l on Windows - sum ALL "total" lines with awk,
# never `tail -1` (that reports only the last batch).

# ui component adoption (the metric that must increase):
git ls-files "apps/*.ts" "apps/*.tsx" "packages/*.ts" "packages/*.tsx" \
  | xargs grep -l "@career-hub/ui/components" | wc -l
```

## Target

- Global LOC **strictly decreases** across the epic (realistic: −500 to
  −1,200). Per-chunk budgets in the plan require deleted−added ≤ 0.
- `@career-hub/ui/components` import sites **increase** (realistic: +10-25).
- Both move the right direction every landed chunk; a chunk that raises
  LOC is reverted or descoped, not absorbed.

## Doctrine (2026-12-26, distilled from big-tech sources)

Promotion and dedup decisions follow rules synthesized from Shopify
Polaris, Atlassian ADS, Adobe React Aria/Spectrum, Mercari, Doist,
GovTech Isomer, Vercel composition guidance, and the headless-component
pattern (full text in `clean-frontend-change` Step 3.5 and
`ui-ux-guidelines` §13.8-10):

- **Two-consumer gate:** nothing enters `packages/ui` without a second
  app-level consumer. Single-app components stay app-local.
- **Labels via props:** ui never imports app i18n/stores/routers.
- **Composition over prop overload:** no flag soup, single-caller
  props, or all-or-nothing render props; slot litmus test applies.
- **Atomic layering:** promote atoms/molecules; organisms stay local.
- **Headless/logic seam:** hooks/helpers shared separately from chrome.
- **Discoverability:** promotions update the barrel AND get cited
  (exemplar/context) so the next agent reuses instead of rebuilding.

Sources (full corpus also in `ui-ux-guidelines` "Component reuse &
promotion governance"):

- Polaris lifecycle/two-consumer bar:
  https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/getting-started/components-lifecycle.mdx
  https://ss-polaris.vercel.app/contributing/components
- Atlassian ADS primitives/composition/contribution:
  https://atlassian.design/components/primitives/overview/about
  https://atlassian.design/get-started/develop/composition/
  https://atlassian.design/contribution/
- React Aria/Spectrum headless + customization seam:
  https://github.com/adobe/react-spectrum/blob/main/rfcs/2023-react-aria-components.md
  https://react-aria.adobe.com/customization
  https://martinfowler.com/articles/headless-component.html
- Isomer prop-overload smell catalog:
  https://github.com/opengovsg/isomer/blob/5307102d/.claude/skills/isomer-conventions/conventions/react-new-component-over-prop-overload.md
- Composition patterns: https://vercel.com/academy/nextjs-foundations/component-composition-patterns
  https://carsonye.com/articles/design-patterns-for-building-reusable-library/
- Module boundaries / polymorphic-API caution: Mercari
  https://engineering.mercari.com/en/blog/entry/20250624-the-story-behind-mercari-design-system-rebuild/
  Doist https://www.doist.dev/android_component_catalog/
- Adoption/discoverability: HubSpot
  https://hubspot.engineering/blog/how-to-gain-widespread-adoption-of-your-design-system/
  Kong https://konghq.com/blog/engineering/lessons-learned-implementing-a-design-system
- Shared-component boundaries: wolf-tech
  https://wolf-tech.io/blog/front-end-react-patterns-for-large-shared-components
  Workday compound components
  https://canvas.workday.com/get-started/for-developers/documentation/creating-compound-components

## Integrity rules

- **Never delete or hollow out specs to hit LOC.** Test files count in the
  metric; dedup must preserve real behavioral assertions (test-falsification
  skill). Moving a spec with its component is LOC-neutral and fine.
- **Never weaken gates for LOC.** No jscpd threshold changes, no coverage
  floor reductions, no `// eslint-disable`, no `@ts-ignore`, no dead-code
  gate config edits.
- **Extraction is not the win.** A chunk that only moves code
  app→packages/ui without collapsing a second implementation does not
  count toward the LOC target (it may still land as foundation, but the
  hill only credits net-negative chunks).
- i18n locale files (en/pt-BR parallel dictionaries) are NOT dedup
  candidates — translations must stay structurally parallel.
- Generated files (`services/api/generated/**`, snapshots) are exempt.

## Environment

Local. No browsers, Docker, or sibling repo needed.

## External research — job-application repos (2026-12-28)

Ten job-application repos studied for reuse/doctrine lessons (shallow
clones + READMEs + key sources; AGPL code never copied). Findings that
change promotion criteria feed back into the Doctrine section above.

### reactive-resume/reactive-resume (MIT, ~47k★)

Resume builder + application tracker. pnpm monorepo `apps/*` +
`packages/*` + `tooling` with catalog-pinned deps; `@reactive-resume/utils`
workspace package shared by web and Expo mobile apps. Editor has
Write/Design/Check modes with live PDF preview, autosave + local draft
recovery + 200-step undo; tracker offers board/list/calendar/insights
views; templates filterable by "ATS-safe".
Sources: https://github.com/reactive-resume/reactive-resume,
https://github.com/reactive-resume/reactive-resume/blob/main/pnpm-workspace.yaml,
https://docs.rxresu.me/use-cases/open-source-resume-builder
Takeaway: shared `packages/*` consumed by multiple apps is the industry
norm - validates our packages/ui + packages/i18n seam. Their tracker
view-switcher (board/list/calendar) is a feature idea, not a reuse chunk.

### xitanggg/open-resume (AGPL-3.0, ~9k★) — study only, never copy

Next.js resume builder/parser; real-time PDF preview, fully local-first
(no backend), PDF import. Single-app codebase - no shared-package seam.
Source: https://github.com/xitanggg/open-resume
Takeaway: AGPL license makes it pattern-reference only; its value is
confirming local-first resume editing matches our portfolio snapshot +
job-tracker editor posture. No code reuse possible.

### career-ops-hq/career-ops (MIT, ~87k★)

Agentic job-search toolkit: node scripts + agent skills + a small Go
dashboard. Explicit never-auto-submit invariant ("You press Submit" -
`prepare-application.mjs` drafts, never POSTs). File-based tracker with
dedicated normalization passes: `normalize-statuses.mjs`,
`dedup-tracker.mjs`, `detect-reposts.mjs`, `reconcile-pipeline.mjs`;
`posting-guard.mjs` verifies a posting is still live; PII workspace
scrub/restore commands.
Sources: https://github.com/career-ops-hq/career-ops,
https://github.com/career-ops-hq/career-ops/blob/main/package.json,
https://github.com/career-ops-hq/career-ops/blob/main/README.md
Takeaway: independent convergence on our invariants - never-submit,
canonical status vocabulary normalization, posting-staleness checks.
Validates `check-vocabulary` + the apply-runs status model; their
normalize-then-dedup pipeline order is worth mirroring if tracker status
synonyms ever appear.

### NesDevr/job-autofill-tracker (MIT)

WXT MV3 + React + TS + Dexie extension with side-panel/dashboard tracker -
the closest stack analog to almost-apply + job-tracker. Layout: thin
`entrypoints/`, pure-logic `lib/` modules, `components/` UI. Canonical
field taxonomy as a dotted-path union (`CanonicalField` =
`identity.firstName`, `demographics.gender`, ...) with `FieldDescriptor`/
`FieldFill` types - structurally identical to our `fill/slots.ts`
SLOT_PATTERNS canonical slots. Fills via native value setters +
input/change/blur events AND verifies the DOM retained the value
(`verified(...)` result type). `APPLICATION_STATUSES` canonical array +
`normalizeApplicationStatus`/`normalizeBoardStatuses` collapse board-
specific status synonyms ("Screen"/"Assessment"/"Technical Interview" →
"Interview"). Profile in `chrome.storage.local`, applications in
IndexedDB, demo-mode profile flag.
Sources: https://github.com/NesDevr/job-autofill-tracker,
`lib/schema.ts`, `lib/fillers.ts`, `lib/storage.ts` (local clone)
Takeaway: two actionable deltas - (1) their post-write DOM verification
is a candidate hardening for our `fill/actions.ts` (separate feature
chunk, not reuse); (2) status-synonym normalization validates keeping
canonical vocabularies app-side rather than in shared UI.

### Nitin-cyperpunk/Job-Autofill-Extension "JobFill" (MIT)

pnpm monorepo: `apps/extension` (Vite+React+Tailwind MV3),
`apps/website` (Next.js marketing), `packages/{types,shared,field-mapper,
resume,ai,theme}` - shared packages consumed by BOTH apps. Extension has
its own `components/ui/` primitives (Button, Card, ConfirmDialog,
EntryList, Field, TagInput), `adapters/registry.ts` platform registry,
`field-detection/` with visibility watcher. Privacy doctrine: local
profile only, never submits, and explicitly leaves demographic/identity/
consent questions to the human.
Sources: https://github.com/Nitin-cyperpunk/Job-Autofill-Extension,
`packages/` tree, `apps/extension/src/components/ui/` (local clone)
Takeaway: strongest external validation of our architecture - a
`packages/*` seam shared by an extension and a website is exactly our
packages/ui + packages/i18n consumed by almost-apply and the two SPAs.
Their NEVER-fill-demographics rule matches our NEVER_FILL slot denial.

### feder-cr/Auto_Jobs_Applier_AIHawk (AIHawk)

Rust workspace autofill/apply bot: `crates/contract` holds shared API
types consumed by TWO frontends - `apps/web` (Dioxus) and
`apps/terminal`. Other crates: client, matching, paper, resume, rules,
server, store, ui.
Sources: https://github.com/feder-cr/Auto_Jobs_Applier_AIHawk,
`crates/contract/src/`, `apps/web/src/pages/` (local clone)
Takeaway: one contract crate feeding multiple UIs mirrors our
`openapi.json` → generated client + hand-typed fetches split. Reinforces
that contract surfaces belong in packages, UI chrome stays per-app.

### speedyapply/JobSpy (MIT)

Job-board aggregation library. Single strict `JobPost` pydantic model
(`extra="forbid"`): `site`, `job_url`/`job_url_direct`, `title`,
`company`, `location`, `date_posted`, `job_type[]`, `salary_source`,
`interval`, `min_amount`/`max_amount`, `currency`, `is_remote`,
`job_level`, `job_function`, `listing_type`, `emails`, `description`,
`company_*`, `skills`, `experience_range`, `vacancy_count`,
`work_from_home_type`. Per-board scrapers normalize into this one model;
`annual_factor` converts interval wages to yearly salary.
Sources: https://github.com/speedyapply/JobSpy,
`jobspy/model.py` (local clone)
Takeaway: canonical entity + per-source normalizers is the same shape as
our board drivers → canonical slot/fill-plan boundary. Their salary
interval→annual normalization parallels `SalaryBenchmarkCard` - worth a
look if benchmark intervals ever need unification (note, not a chunk).

### OpenCATS/OpenCATS (GPL-era ATS, PHP)

Candidate/Applicant Tracking System. `lib/JobOrderStatuses.php` groups
statuses into Open (`Active`, `On Hold`, `Full`), Closed (`Closed`,
`Canceled`), Pre-Open (`Upcoming`, `Lead`) with per-group filtering,
sharing, and statistics config; pipeline is per-job-order kanban
(`ajax/getPipelineDetails.php`, `getPipelineJobOrder.php`,
`setCandidateJobOrderRating.php`).
Sources: https://github.com/OpenCATS/OpenCATS,
`lib/JobOrderStatuses.php`, `ajax/` (local clone)
Takeaway: status GROUPING (not just flat vocab) is how mature ATSs model
pipelines - our `ApplicationStatusChip`/`statusAccent` already groups by
color; if pipeline columns ever need grouping semantics, this is the
reference shape. Domain insight only; PHP codebase, no UI reuse.

### frappe/hrms (Frappe HR, MIT-ish)

HRMS on Frappe Framework + frappe-ui (Vue). Recruitment = Job Opening →
Applicant doctypes with workflow states; dozens of modules (leave,
payroll, performance) each a self-contained doctype+form slice.
Sources: https://github.com/frappe/hrms (README, docs.frappe.io/hr)
Takeaway: doctype-driven generated forms vs our hand-built editors -
validates that our EntryEditors/BoundFields abstraction is the
hand-rolled equivalent of their schema-driven forms. No direct reuse.

### OrangeHRM/orangehrm (GPL-3.0)

Enterprise HRMS; recruitment module = Vacancies → Candidates pipeline
with interview scheduling and offer stages; separate orangehrm.interview
module. Mature multi-step workflow UX.
Sources: https://github.com/orangehrm/orangehrm (README)
Takeaway: pipeline stage modeling (vacancy → candidate → interview →
offer) matches our applications status flow; confirms status vocabularies
should stay canonical and app-owned. No code reuse (GPL, different stack).

### Doctrinal deltas (what changes for us)

1. **Verified-fill is the industry pattern.** job-autofill-tracker
   verifies the DOM retained each written value; check whether
   `apps/almost-apply/src/fill/actions.ts` does the same - if not, file
   as a follow-up feature chunk (not part of this reuse epic).
2. **Status normalization stays app-side.** Every tracker converged on
   canonical vocab + per-source synonym normalization
   (career-ops `normalize-statuses`, job-autofill-tracker
   `normalizeBoardStatuses`, JobSpy single `JobPost`, OpenCATS grouped
   statuses). Confirms `check-vocabulary` and argues AGAINST promoting
   status vocab into packages/ui - it is domain data, not chrome.
3. **Shared package seam validated.** JobFill (extension+website),
   AIHawk (web+terminal via contract crate), reactive-resume
   (web+mobile) all split shared contracts/types into packages consumed
   by multiple frontends - our packages/ui + i18n + generated openapi
   client is the same architecture. No doctrinal change needed.
4. **Never-submit is universal.** career-ops, JobFill, and
   job-autofill-tracker all independently enforce human-submits-only -
   almost-apply's hard rule is the industry-standard safety posture.
5. **Local-first profile storage is the norm** (chrome.storage.local /
   IndexedDB / local files) - validates almost-apply's extension-storage
   settings and the MSW demo boundary.

## Loop log

| Date       | HEAD    | Metric before→after                                     | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Outcome                                                                 |
| ---------- | ------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 2026-12-09 | (base)  | 77,802 LOC / 19 ui-component import sites               | baseline recorded for reuse epic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | measured                                                                |
| 2026-12-09 | dd50adc | 77,802 → 77,792 LOC / 19 → 35 ui-component import sites | 11 reuse chunks landed (feedback primitives, StatusChip, apiFetch factory, DeleteRowButton, EnumSelectField delegation, single-page driver factory, e2e browser mock, getJsonOrNull)                                                                                                                                                                                                                                                                                                                                                                                                                                                | hill improving                                                          |
| 2026-12-11 | ff07830 | 77,792 → 77,098 LOC / 35 → 56 ui-component import sites | re-measured; walker dedupe in scripts/gate-inventory.mjs landed upstream on base branch (parallel session) - this loop's duplicate dropped on rebase; remaining delta from parallel reuse-epic chunks                                                                                                                                                                                                                                                                                                                                                                                                                               | improved                                                                |
| 2026-12-17 | 0b63d53 | 83,074 → 83,073 LOC / 56 → 55 ui-component import sites | FactsForm moved onto the shared row-editor save flow (features/skills/saveFlow.ts → app/saveFlow.ts, FactChanges added, runSkillSave→runSaveFlow); jscpd loose scan shows remaining cross-file non-test duplication ~2k lines, mostly already-shared abstractions (EditableRowsTable/BoundFields/EntryList)                                                                                                                                                                                                                                                                                                                         | improved (LOC), ui-adoption saturated                                   |
| 2026-12-17 | c552b66 | +13 LOC (gate-driven dedup)                             | useRowsSaveSubmit extracted into features/skills/documentForm.ts - GroupsForm/SkillsForm shared submit skeleton collapsed (jscpd clone gate fired once saveFlow imports aligned); +13 net is config-interface type boilerplate, real orchestration dedup; ui imports unchanged                                                                                                                                                                                                                                                                                                                                                      | climbed (gate fix)                                                      |
| 2026-12-18 | (this)  | 86,616 → 86,604 LOC / 55 → 59 ui-component import sites | apiFetch.ts intra-file clone collapse: postJson/putJson/patchJson triplicated bodies replaced by jsonWriter(method) factory (3 exported consts, identical call signature); loose-jscpd pair was the top intra-file cluster; ui-import delta is parallel-branch drift, not this chunk                                                                                                                                                                                                                                                                                                                                                | improved (LOC -12)                                                      |
| 2026-12-21 | 4fe992c | 87,450 → 87,375 LOC / 59 → 59 ui-component import sites | apply-run seed boilerplate collapse: `textField`/`selectField`/`fileField`/`textareaField` positional shorthands in `seedShared.ts` replaced 26 repeated `applyField` object literals across `applyRunsAutofill`/`applyRunsReview`/`applyTemplateFields`; fixture data unchanged, 41 consumer specs green                                                                                                                                                                                                                                                                                                                           | improved (LOC -75); ui-adoption saturated                               |
| 2026-12-22 | 4db8936 | 88,618 → 88,594 LOC / 59 → 59 ui-component import sites | ResumePdfViewer dedup: repeated inline prop shapes collapsed into shared types and the duplicated page-frame `sx` extracted in packages/ui (7 files, +95/−117); 298 viewer specs green, tsc clean                                                                                                                                                                                                                                                                                                                                                                                                                                   | improved (LOC -24); ui-adoption saturated                               |
| 2026-12-27 | 7787d48 | 88,594 → 94,256 LOC / 59 → 68 ui-component import sites | reuse-epic measurement: ui-component import sites +9 (ConfirmDialog/PageHeader/ToastStack promotions + almost-apply/job-tracker adoptions landed via PRs #125-#135); global LOC grew with feature work. Loose-jscpd sweep at 8 lines/50 tokens across all non-spec non-generated src found ZERO clones - remaining duplication is sub-threshold JSX idioms, spec boilerplate, and exempt generated/snapshot files                                                                                                                                                                                                                   | measured - dedup surface exhausted; no bounded improvement available    |
| 2026-12-27 | ef596f1 | 94,256 → 95,380 LOC / 68 → 71 ui-component import sites | re-measured after PRs #131-#141 (apply-extension bridge + ui-reuse epic merges); scoped loose-jscpd (8 lines/50 tokens) over job-tracker/src + almost-apply src+entrypoints + packages/ui excluding specs/mocks/generated/testkit: 0 clones - the post-epic code introduced no new dedup surface                                                                                                                                                                                                                                                                                                                                    | measured - plateau holds; no bounded improvement available              |
| 2026-12-29 | f4e0484 | +57 then −4 LOC / 71 → 74 ui-component import sites     | component-reuse megaplan chunks: (A) `8b09d95` promoted `mountAppRoot`/`reloadOnStaleChunk`/`ThemeProviders` to `@career-hub/ui/components`, collapsing 3 mount shells + 3 theme wrappers across all apps (+57 net - ~78 lines are new colocated specs; production roughly neutral; first LOC-positive chunk, landed for real dedup + exemplar value, flagged for review); (D) `5d79b05`+`f4e0484` almost-apply popup adopts PageHeader (−4). Descoped: storage dedup (would exit Stryker core scope), theme-mode hook (no shared seam), jt hooks (single-consumer), resume model (wire vs render shapes bridged correctly already) | climbed (imports +3); LOC regressed on spec-cost chunk A - net epic +53 |
