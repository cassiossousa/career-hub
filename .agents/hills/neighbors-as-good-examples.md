---
hill: neighbors-as-good-examples
area: .agents/exemplars registry + all code surfaces (exemplars span the repo and sibling checkouts)
last-measured: 4cac044 @ 2026-12-30
---

# Neighbors as good examples - exemplar density

Gates enforce floors and hills reward direction, but nothing measured
how many concrete files an agent can pattern-match against. This hill
counts **verified exemplar entries** - curated pointers to files that
exemplify how to write and organize code, both inside this monorepo and
in sibling projects (`dev-standards`, `career-hub-api`, `eslint`,
`sudoku-next`, `business-cards`).

## Baseline

Registry created 2026-12-18 with 16 seed exemplars covering all 9
canonical areas (3 apps, 2 packages, scripts, orchestrators, e2e,
.agents) plus 4 sibling-repo exemplars. First measurement:
`file=16 verified=16 repo-missing=0 broken=0 link=0 orphans=0
areas=9/9`.

## Fitness command

```bash
node .agents/exemplars/verify.mjs
```

Prints a parseable summary line:
`exemplars: file=N verified=N repo-missing=N broken=N link=N orphans=N areas=X/9`
Exit 1 on schema violations, broken paths, or orphans.

## Target

- **Verified exemplar count strictly increases** each loop (one bounded
  batch per loop - see integrity rules).
- **All 9 areas covered** (baseline already at 9/9 - the climb is
  depth, not just coverage: a second exemplar per area showing a
  different virtue).
- **Orphans = 0** always - every exemplar cited from `AGENTS.md`,
  `.agents/context/**`, or `.agents/skills/**`.
- **Broken = 0** - drift surfaces as verify failure; re-point or prune.

## Integrity rules

- **Judgment is reviewed, not gated.** `why` must name the concrete
  exemplary property (>= 20 chars, enforced); the loop log records the
  rationale for each addition. "It exists" is not a reason.
- **Exemplars must pass current gates.** Never register generated,
  vendored (`.standards/`), snapshot, or locale-dictionary files.
- **One bounded batch per loop.** A climb adds a small set (baseline
  guidance: <= 8) aimed at the thinnest areas or newest canonical
  patterns - not a registry dump.
- **Citations are part of the change.** An exemplar without a citation
  surface edit in the same commit fails verify - this hill exists to
  change agent behavior, not to accumulate doc strings.
- **`kind: "link"` entries never count** toward verified/areas metrics;
  they are pointers, not proof.
- **Sibling repos are read-only.** Exemplars there are cited by
  repo-relative path (+ optional `ref` commit); never write to them.
- **Never weaken verify.mjs to pass.** Schema/area/orphan rules are the
  metric - changing them is a reviewed gate change requiring approval.

## Environment

Local. Sibling checkouts (`../dev-standards`, `../career-hub-api`,
`../eslint`, `../sudoku-next`, `../business-cards`) are optional: absent
repos report `repo-missing` (not counted, not failed); present repos
with broken paths fail.

## Loop log

| Date       | HEAD    | Metric before→after | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Outcome      |
| ---------- | ------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 2026-12-18 | pending | hill registered     | registry + verify.mjs + 16-entry seed covering 9/9 areas, citations wired into all 6 context files + AGENTS.md                                                                                                                                                                                                                                                                                                                                                                    | registered   |
| 2026-12-18 | HEAD    | 16 → 24 verified    | first climb batch (+8): documentForm hook + EditableRowsTable (job-tracker dedup exemplars), almost-apply submit-boundary, portfolio navbar-a11y, i18n provider factory, business-cards Vue colocated spec, eslint rule-pair detection, dev-standards falsification spec; citations appended in 5 context files                                                                                                                                                                   | climbed (+8) |
| 2026-12-21 | pending | 24 → 30 verified    | second climb batch (+6) aimed at thinnest areas: almost-apply/slot-matching (data-driven SLOT_PATTERNS + NEVER_FILL), e2e/almost-apply-never-submit (Playwright never-submit proof), portfolio/storage-boundary (single storage module w/ degradation), ui/error-boundary, i18n/locale-contract-testkit, orchestrators/plan-scheduler; citations appended in 5 context files; verify.mjs green                                                                                    | climbed (+6) |
| 2026-12-22 | d395562 | 30 → 38 verified    | third climb batch (+8) aimed at thinnest areas (orchestrators, e2e) plus architecture-as-data patterns: declarative plan definitions, tree-rule modules, gate-inventory reporter, architecture.spec guardrails, apiFetch factory, singlePage driver factory, portfolio resilience e2e, theme tokens; citations appended in 5 context files; verify.mjs green (38 verified, orphans=0)                                                                                             | climbed (+8) |
| 2026-12-27 | HEAD    | 38 → 42 verified    | fourth climb batch (+4) registering the ui-reuse-epic outputs as exemplars: scripts/ui-boundaries-gate (AST boundary gate), ui/toast-stack, ui/confirm-dialog, ui/page-header (promoted shared primitives); citations appended in monorepo.md + ui-package.md context exemplar lines; verify.mjs green (42 verified, orphans=0, areas=9/9)                                                                                                                                        | climbed (+4) |
| 2026-12-27 | ef596f1 | 42 → 48 verified    | fifth climb batch (+6) aimed at thinnest areas (e2e, .agents) plus newest canonical patterns from the apply-extension bridge: job-tracker/extension-bridge (capability-probed chrome.runtime seam), almost-apply/run-bounded-fill + message-router, e2e/job-tracker-storage-faults, scripts/mutation-targets-registry, agents/exemplar-registry; citations appended in job-tracker-app.md, almost-apply-app.md, monorepo.md; verify.mjs green (48 verified, orphans=0, areas=9/9) | climbed (+6) |
| 2026-12-30 | 4cac044 | 49 → 57 verified    | sixth climb batch (+8) aimed at thinnest areas (orchestrators, i18n, professional-portfolio, e2e): orchestrators/lint-plan, e2e job-tracker url-filters + locale-matrix + portfolio wcag-smoke + deep-a11y, portfolio site-mappers + resume-document, i18n provider-spec; citations appended in monorepo.md, portfolio-app.md, i18n-package.md; verify.mjs green (57 verified, orphans=0, areas=9/9); loop doc loops/2026-12-30-neighbors-as-good-examples.md                     | climbed (+8) |
