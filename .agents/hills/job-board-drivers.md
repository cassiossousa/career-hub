---
hill: job-board-drivers
area: apps/almost-apply
last-measured: 2026-12-02 @ loop-1
---

# Job-board driver coverage

## Baseline (2026-12-02)

Two drivers: `src/boards/solides/driver.ts` (Sólides `/curriculo?vacancyId=`)
and `src/boards/greenhouse/driver.ts` (Greenhouse job board). Driver specs
simulate mocked wizards/boards step-by-step. Hill loop: each iteration must
add one more validated board beyond these.

## Fitness command

```bash
npm run check-test --workspace almost-apply
# plus manual/real-board validation notes recorded in the loop log
```

## Target

**Each loop must bring out at least one more valid job board** (beyond
Sólides) with **at least one e2e-style spec** that simulates the board's
DOM and drives `run<Board>Fill` (or the generic fill path) far enough to
prove progress: filling out everything in at least one application step
(e.g. credentials step, resume/experience step) OR advancing at least one
application step. A board counts as "valid" only when its real URL/DOM
structure was actually inspected - never an "I know what I'm doing"
guess; record the inspected URL + DOM evidence in the loop log.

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
  `node apps/almost-apply/scripts/new-board.mjs <kebab-name>`).

## Environment

Local - Jest + jsdom. Real-board DOM inspection needs a browser (manual
step, documented in loop log).

## Loop log

| Date       | HEAD | Metric before→after | Change                                                     | Outcome    |
| ---------- | ---- | ------------------- | ---------------------------------------------------------- | ---------- |
| 2026-12-02 | -    | 1 board (Sólides)   | hill registered; Sólides mocked-wizard spec already exists | registered |
