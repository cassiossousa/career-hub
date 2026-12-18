# Loop 2026-12-18 - megaplan: ui-ux-guidelines + component-reuse + neighbors-as-good-examples

Scope: three hills in one bounded pass on branch
`hill-climb/2026-12-18-design-exemplars` (worktree `career-hub-design`).
Pre-registered plan with hard budgets: exemplar seed <=16, climb batch
<=8, ui-ux fix capped at worst cluster, dedup = one clone pair per loop.

## neighbors-as-good-examples (new hill)

**Chunk A - registry + hill registration (commit `5d13739`, 13 files):**
`.agents/exemplars/` created: `index.json` (16-entry seed covering all
9 canonical areas), `verify.mjs` fitness command (fails on broken paths,
schema violations, uncited exemplars), `verify.spec.mjs` (10 falsification
specs), `README.md`. Hill file + index row + AGENTS.md pointer; citations
wired into all 6 context files so orphans=0 at birth. Seed spans in-repo
files plus sibling checkouts (`dev-standards`, `eslint`, `sudoku-next`,
`business-cards`, `career-hub-api`) - all paths verified to exist before
registration.

**Chunk D - first climb (this commit, +8 verified, 16 -> 24):**
aimed at thinnest areas and freshest dedup exemplars:
`job-tracker/document-form-hook` + `job-tracker/editable-rows-table`
(the abstractions the component-reuse hill just validated),
`almost-apply/submit-boundary` (deny-by-default FillPermit core),
`portfolio/navbar-a11y` (file fixed in Chunk B), `i18n/translation-provider`,
`business-cards/vue-colocated-spec` (cross-stack colocated-test exemplar),
`eslint/no-boolean-dispatch` (rule-pair shared detection),
`dev-standards/gate-spec-falsification` (falsification-spec shape).
Citations appended in 5 context files. Verify: `file=24 verified=24
repo-missing=0 broken=0 link=0 orphans=0 areas=9/9`; spec suite 10/10.

## ui-ux-guidelines

**Chunk B (commit `1c88e4f`, 4 files):** audited portfolio Navbar against
SKILL.md sections 9/13 after pre-scan showed all cheap probes clean
(labelled IconButtons, no onClick-divs, placeholders all have aria-labels).
Found one real violation: `Toolbar sx={{ minHeight: '80px !important' }}`

- sx already outranks MUI's mixins.toolbar breakpoint rules in the cascade,
  so `!important` was fighting a position sx already wins. Dropped it;
  Navbar.spec.tsx 5/5 green. SKILL.md section 13.1 tightened to name the
  two sanctioned `!important` exceptions (error-boundary fallback,
  print/global stylesheet). Hill log + index updated.

**Deferred decision point (needs user approval - gate tightening):**
`eslint-plugin-ai-guard@1.4.10` ships 38 rules, ~15 enabled. Unused
candidates with real value here: `no-duplicate-logic-block` (reinforces
component-reuse), `no-floating-promise`, `no-hardcoded-secret`,
`no-insecure-random`, `no-unvalidated-cast`. Corpus probe for tautological
tests came back clean (0 snapshot tests, 3 borderline all-mock specs all
legitimate, all `toBeTruthy` hits valid) - the existing
`no-tautological-assertion` + `no-assertionless-test` +
`no-test-env-branch` wiring is sufficient for now.

## component-reuse

**Chunk C (this commit):** picked the top intra-file jscpd cluster -
`services/api/apiFetch.ts` postJson/putJson/patchJson triplicated bodies
differing only in HTTP verb. Replaced with a `jsonWriter(method)` factory
exporting the same three signatures as consts (precedent:
`DEFER_INVALIDATION` is already an exported const). Net -12 LOC
(86,616 -> 86,604); apiFetch.spec.ts 8/8 green, `tsc -b` clean.

**Context:** global LOC is in debt vs the 2026-12-17 log (~+2.6k from
R2-enforcement inlining and parallel merges; ui-import sites recovered
to 59). Remaining loose-jscpd clusters are mostly semantic duplication
(GroupsTable/SkillsTable row skeleton, HubInterviews/HubOffers structure,
EntryEditors trio, eslintAgentRules/eslintSpecRules) - each needs a
judgment call per loop, not mechanical merging. Vendored-script clusters
(`check-single-use-files.mjs`, `check-api-mocks.mjs`) are off-limits
here - they would require a dev-standards change + re-vendor.

## Verification

- `node .agents/exemplars/verify.mjs` - OK (24/24, 0 orphans)
- `node --test .agents/exemplars/verify.spec.mjs` - 10/10
- `npx jest apps/job-tracker/src/services/api/apiFetch.spec.ts` - 8/8
- `npx jest apps/professional-portfolio` Navbar spec - 5/5
- `npx tsc -b apps/job-tracker` - clean
- Full `npm run verify:all` deferred to pre-push (runs on push).
