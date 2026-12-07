# Loop 2026-12-07 - career-hub

Scoped run: `job-board-drivers` hill only (user-directed single-hill
loop). HEAD at start: `9c3cb9f`.

## Registry self-improvement

- `job-board-drivers.md` Target tightened: the required spec must drive
  `runBoundedFill` end-to-end (site resolution → boundary verify →
  driver dispatch → `aa:report`), not the driver function in isolation.
- `hill-climb/SKILL.md` Hard stops gained the matching rule: never
  accept a spec that calls an internal function when the hill's target
  says e2e.

## Per-hill results

| Hill              | Metric before→after | Outcome  | Notes                                                        |
| ----------------- | ------------------- | -------- | ------------------------------------------------------------ |
| job-board-drivers | 3 boards → 4        | improved | +Workable driver; e2e spec drives runBoundedFill on real DOM |

## Board added: Workable

- Inspected URL: `https://apply.workable.com/huggingface/j/81B46579FE/apply/`
  (2026-12-07). SPA shell fetched via curl; rendered structure confirmed
  against the live form markup (form API
  `apply.workable.com/api/v1/jobs/{code}/form` + atsfill's captured
  fixture). No login, no interaction, nothing submitted.
- DOM evidence: `<form data-ui="application-form">` with
  `section[data-ui="section"]` blocks; labels resolve via
  `aria-labelledby` → `*_label` spans; file inputs in
  `[data-role="dropzone"]`; custom questions `div[data-ui="CA_N"|"QA_N"]`;
  GDPR checkbox; hidden `#turnstile-container`; submit control
  `<button data-ui="apply-button" type="submit">Submit application</button>`.
- Registry: host `apply.workable.com`, path `/\/j\/[^/]+\/apply\/?$/`,
  spec selector `[data-ui="apply-button"]` + submit label pattern,
  `verify: 'submit-present'`.
- Specs: `driver.spec.ts` (driver-level, shared `testkit/workableForm.ts`
  fixture) + `e2e.spec.ts` (jsdom on the real apply URL driving
  `runBoundedFill`: inert on posting page, done report + filled values +
  submit never clicked on apply page).
- Pairs with backend `infrastructure/ats/workable.py` (ADR 0030).

## Live-browser validation (hard requirement)

Real Chromium + built `chrome-mv3` extension, seeded `activeFill` pointing
at the live apply URL, real `apply.workable.com` page - no mocks:

- Filled: `firstname`, `lastname`, `email`, `phone` (site mask
  reformatted), `cover_letter` (proposed answer), and custom question
  `CA_10626` "Expected salary" via the `salary_expectation` slot -
  label-based matching works on real per-form field ids.
- Correctly untouched: resume file input, "Github profile"/"Linkedin"
  textareas, QA essay questions (no proposed answers), GDPR consent
  checkbox, radios/combobox.
- `<button data-ui="apply-button">Submit application</button>` present
  and never clicked; nothing submitted.
- Manual tool: `apps/almost-apply/live-workable-check.mjs` (headed
  Chromium + `.output/chrome-mv3`, seeds storage.session, dumps field
  state). Reusable pattern for future board validations.

## Verification

- `npm run check-test --workspace almost-apply` - 28 suites / 241 tests green
- `npm run check-types --workspace almost-apply` - clean
- Live browser run on the real Workable apply page - see above

## Commits

- feat commit (this loop): Workable board driver + specs + docs
- this file + hill/index/skill updates: bookkeeping commit
