---
hill: job-board-drivers
area: apps/almost-apply
last-measured: 69e564c — 2026-12-21
---

# Job-board driver coverage

> **Frozen 2026-12-22.** Sólides is the only active application channel;
> do not add boards or climb this hill. All drivers stay registered and
> functional (re-enableable by use); the never-submit/boundary
> invariants below still apply to every board.

## Baseline (2026-12-07)

Four drivers: `src/boards/solides/driver.ts` (Sólides `/curriculo?vacancyId=`),
`src/boards/greenhouse/driver.ts`, `src/boards/lever/driver.ts`, and
`src/boards/workable/driver.ts` (Workable `/j/{code}/apply/`). Driver
specs simulate mocked wizards/boards step-by-step; board loops also
require an e2e spec through `runBoundedFill`. Hill loop: each iteration
must add one more validated board beyond these.

## Fitness command

```bash
npm run check-test --workspace almost-apply
# plus manual/real-board validation notes recorded in the loop log
```

## Target

**Each loop must bring out at least one more valid job board** (beyond
Sólides) with **at least one e2e-style spec** that simulates the board's
DOM and drives the fill **end-to-end through `runBoundedFill`** - the
real content-script orchestration (site resolution → boundary verify →
driver dispatch → `aa:report`), not the driver function in isolation.
A driver-only spec does not count. The simulated page must prove
progress: filling out everything in at least one application step
(e.g. credentials step, resume/experience step) OR advancing at least
one application step. A board counts as "valid" only when its real
URL/DOM structure was actually inspected - never an "I know what I'm
doing" guess; record the inspected URL + DOM evidence in the loop log.

## Integrity rules

- **Never submit.** Same invariant as Sólides: `findNextButton`/
  `SUBMIT_LIKE`/`NEXT_LIKE` exclusions apply to every board; specs must
  assert the submit control is never clicked.
- **Boundary or nothing.** Every new board MUST ship a `SITE_REGISTRY`
  entry in `src/boards/boundary.ts` with a `SubmitBoundarySpec` (selector
  and/or label pattern identifying the submit-limit control, confirmed
  against the real board DOM) and a `verify` strategy. A board without a
  defined boundary is hard-blocked by design - that is the feature, not
  a bug to route around.
- Specs simulate the board with mocked DOM pages (jsdom) - real-board
  inspection informs the mock; the mock must mirror observed structure
  (field names, button labels, step order), not an idealized form.
- `browser.*` APIs stay mocked via `wxt/browser`; no weakening of the
  content-script→background routing rule.
- One board per loop is enough - bounded change, own commit.
- Driver selection is data-driven where possible (per-board module under
  `src/boards/<board>/`, one `<board>.content.ts` entrypoint per board
  dispatched by host/path via the boundary registry; scaffold with
  `npm run scaffold-board --workspace almost-apply -- <kebab-name>`
  (script: `apps/almost-apply/scripts/scaffold-board.mjs`).

## Environment

Local - Jest + jsdom. Real-board DOM inspection needs a browser (manual
step, documented in loop log).

## Loop log

| Date       | HEAD    | Metric before→after     | Change                                                                                                                                                                                                                                                                           | Outcome    |
| ---------- | ------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 2026-12-02 | -       | 1 board (Sólides)       | hill registered; Sólides mocked-wizard spec already exists                                                                                                                                                                                                                       | registered |
| 2026-12-07 | -       | 3 boards → 4            | +Workable driver + e2e spec via runBoundedFill                                                                                                                                                                                                                                   | improved   |
| 2026-12-07 | -       | e2e coverage 1→3 boards | +Greenhouse/Lever runBoundedFill e2e specs + shared harness; live-browser validation on all 3 public boards                                                                                                                                                                      | improved   |
| 2026-12-07 | -       | gaps 2→0                | word-boundary slot matching (city⊂ethnicity fix) + Lever cards[] group fill; live-verified on real pages                                                                                                                                                                         | improved   |
| 2026-12-17 | 0b63d53 | 4 boards, no new board  | deferred: adding a board requires live DOM inspection of a real posting plus a boundary spec - a full chunk on its own; not attempted inside a multi-hill loop                                                                                                                   | deferred   |
| 2026-12-21 | 69e564c | 4 boards → 5            | +Ashby driver + e2e spec via runBoundedFill; live DOM inspected on jobs.ashbyhq.com/openai/.../application (async-fetched single-page form); singlePageDriver gained a settle-retry (poll for fillable fields, ~9s budget) since Ashby renders the form well after document_idle | improved   |
