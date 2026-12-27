# Hill loop run - 2026-12-27 (ui-reuse epic closeout)

Branch `epic/ui-reuse/c8-hill-loops`, base `origin/main` @ 7787d48.
Scope: the two hills the megaplan's chunk 8 targets - `component-reuse`
and `neighbors-as-good-examples`. Other registered hills untouched this
loop (frozen/gated/env-dependent per index).

## component-reuse - measured, no bounded improvement available

- Metric before→after: 88,594 → 94,256 global non-generated LOC;
  59 → 68 `@career-hub/ui/components` import sites.
- The +9 import-site delta is the epic itself: ConfirmDialog /
  PageHeader / ToastStack promotions (PR #126) plus job-tracker and
  almost-apply adoptions (#137, #138, #139 open at measurement time).
- LOC growth is feature work + the promoted components/specs landing;
  no chunk in this loop claimed a LOC-negative delta.
- Dedup surface check: loose jscpd at 8 lines / 50 tokens (stricter than
  the 5/40 gate) across `apps/*/src` + `packages/ui`, excluding specs,
  generated, and snapshots → **0 clones**. At 3 lines / 20 tokens the
  only hits are sub-8-line JSX idioms and spec boilerplate (MediaQueryList
  mocks, render helpers) - below any defensible extraction threshold.
- Outcome: `measured`. Forcing a refactor here would be make-work;
  the hill's real remaining work is the open epic PRs' LOC deltas,
  which CI will measure on merge.

## neighbors-as-good-examples - climbed (+4)

- Metric before→after: 38 → 42 verified exemplars; orphans=0,
  broken=0, repo-missing=0, areas=9/9.
- Batch aimed at the epic's own outputs (newest canonical patterns):
  - `scripts/ui-boundaries-gate` → `scripts/check-ui-boundaries.mjs`
    (AST import-boundary gate; cited in `.agents/context/monorepo.md`)
  - `ui/toast-stack` → `packages/ui/components/ToastStack.tsx`
  - `ui/confirm-dialog` → `packages/ui/components/ConfirmDialog.tsx`
  - `ui/page-header` → `packages/ui/components/PageHeader.tsx`
    (all three cited in `.agents/context/ui-package.md`)
- `node .agents/exemplars/verify.mjs` green after the batch.
- Deliberately NOT registered: `HubItemUi`/`useDraftFields` (chunk 4)
  and almost-apply `RunViews` adoption (chunk 7) - those files' exemplary
  properties only exist on unmerged PR branches (#137, #139); exemplars
  must resolve on main.

## Environment

All local; no Playwright/Docker/sibling-repo dependencies hit.

## Follow-up

- `/hub-context-scout` should run once the open epic PRs merge -
  `.agents/context/` should reflect the landed Hub form helpers and
  almost-apply ui adoption.
