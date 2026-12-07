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
- Manual tool: `apps/almost-apply/live-board-check.mjs` (headed
  Chromium + `.output/chrome-mv3`, seeds storage.session, dumps field
  state; `workable|greenhouse|lever` arg). Reusable pattern for future
  board validations.

## Iteration 2 - coverage gap closure (same day)

User audit found only Workable had the required `runBoundedFill` e2e
spec; Greenhouse and Lever had driver-level specs only. Closed the gap:

- New `src/testkit/boundedFillE2e.ts` harness
  (`createBoundedFillHarness` / `installBoundedFillLifecycle` /
  `driveBoundedFill` / `expectBoundedFillInert`) - the per-file
  `jest.mock('wxt/browser')` factory stays in each spec (hoisted),
  everything else shared. `expectSingleDoneReport` +
  `expectReportFilledKeys` added to `fillReportAssertions.ts`.
- `greenhouse/e2e.spec.ts` + `lever/e2e.spec.ts` added; all three board
  e2e specs now drive `runBoundedFill` on their inspected DOM fixtures
  (extracted to `testkit/greenhouseForm.ts` / `testkit/leverForm.ts`,
  shared with the driver specs via `greenhouseActiveFill()` /
  `leverActiveFill()`).
- `live-workable-check.mjs` generalized to `live-board-check.mjs
[workable|greenhouse|lever]` (knip entry updated).

### Live-browser validation, Greenhouse

Real `job-boards.greenhouse.io/figma/jobs/5426468004`, built extension:

- Filled: `first_name`, `last_name`, `email`, `phone` (intl-tel-input
  mask), LinkedIn + Other Website custom questions, "Why Figma" answer,
  and "Preferred First Name" via the `first_name` slot.
- Untouched: resume upload, country, `candidate-location` (Google
  Places autocomplete - see gap below), EEO/demographic selects,
  recaptcha textarea, Greenhouse's own "Autofill my application" button.
- `Submit application` (`type="submit"`) present, never clicked.
- **Gap → fixed same day:** `candidate-location` ("Location (City)*")
  stayed empty live. Captured `fill-report` (local API stub via
  `live-board-check.mjs`) showed reason `could not match control`: the
  field is a react-select combobox and `fillCombobox` polled for options
  without ever typing the value, so the async Google-Places dropdown
  never rendered candidates. Fix in `src/fill/actions.ts`:
  `typeIntoCombobox` writes the value into the combobox's inner text
  input before polling; poll window raised to ~3s for async fetches.
  Fixture updated to real `input.select__input[role=combobox]` markup +
  `installGreenhouseLocationOptions()` simulates the async option fetch
  (options appear only on `input` event - proves type-first ordering).
  Re-validated live: report now lists `candidate-location` filled and
  the react-select container gained `--has-value`.
- **New finding (not fixed):** `hispanic_ethnicity` matched slot
  `location` because normalized `hispanicethnicity` contains substring
  `city` (ethni**city**) and `city→location` precedes
  `ethnicity→ethnicity` in `rules.json`. The ethnicity search box ended
  up with "São Paulo" typed (option match failed → reported missed, no
  wrong selection). `rules.json` is synced from job-tracker-api
  (`sync-slot-rules.mjs`), so the real fix is word-boundary matching or
  an exclusion term on the backend side - logged for a follow-up hill.

### Live-browser validation, Lever

Real `jobs.lever.co/leverdemo31341/.../apply`, built extension:

- Filled: `name`, `email`, `phone`, `location`, `urls[LinkedIn]`.
- The fixture's "Why Demo Site" textarea key does not exist on the live
  posting (its custom questions render as radio/checkbox `cards[]`
  groups) - correctly reported missed, nothing fabricated.
- EEO selects, org, marketing consent, resume untouched; `#btn-submit`
  (JS-handled `type="button"`) present, never clicked.

## Iteration 3 - recorded gaps closed (same day)

Both gaps logged above were fixed end-to-end across the two repos:

### Gap 1: `hispanic_ethnicity` slot hijack (`city` inside `ethnicity`)

- Root cause: normalized `hispanicethnicity` contains substring `city`
  (ethni**city**), and `city→location` precedes `ethnicity→ethnicity`
  in the shared `apply_slot_rules.json` contract.
- Fix (backend, job-tracker-api): `apply_answer_slots.py` now matches
  patterns only at word-start offsets (`_norm_with_word_starts` +
  `_pattern_hit`) - a pattern may begin mid-token never, but may end
  mid-word so prefixed forms still resolve (`sex`→`sexo`,
  `email`→`emails`). `_match_slot`/`_field_text` signatures updated;
  regression specs added (ethnicity, capacity, microphone, telefones).
- Fix (extension): `src/fill/slots.ts` mirrors the same
  word-start semantics (`normalizeWithWordStarts`/`patternHits`);
  `slots.spec.ts` gained the boundary cases. `rules.json` itself is
  unchanged - the contract data was fine, the matcher was wrong.
- Live re-check (Greenhouse, real page): `hispanic_ethnicity` now
  reports `no matching answer` and stays untouched instead of
  receiving the location value; `candidate-location` still fills.

### Gap 2: Lever `cards[]` custom questions

- Backend: new `infrastructure/ats/lever.py` inspection adapter parses
  the server-rendered `/apply` HTML - hidden `cards[{uuid}][baseTemplate]`
  inputs carry the full card schema; emits `ApplyFormField`s keyed
  `cards[{uuid}][field{N}]` with real options. `gateway.py` routes
  `ApplyProvider.LEVER` to it; `apply_url_for` maps Lever postings to
  their `/apply` URL. ~91 lines of `TestLever` specs; validated against
  a real downloaded apply page (14 fields extracted).
- Extension: `fillFields` now groups radio/checkbox inputs sharing a
  `name` into one question-level fill (`fillGroup` +
  `fillOptionGroup` in `actions.ts`); `questionLabelForGroup` resolves
  the question text from `.application-question .application-label`
  (option inputs keep their per-option label). `proposedAnswer` matches
  form fields on normalized label OR raw control name, so backend
  `cards[...]` keys hit DOM `name`s exactly. `fields.ts` also prefers
  the `.application-question` container label for non-option controls,
  giving card selects/textareas and EEO selects clean question labels
  (previously raw `cards[...]` names / all-options blobs).
- Fixture `testkit/leverForm.ts` rewritten to the real page markup
  (application-question structure, multiple-choice radios,
  checkboxes, EEO selects, `btn-submit`); driver + e2e specs assert the
  group fills.
- Live re-check (Lever, real page, built extension): all four card
  questions filled - two dropdown selects, the multiple-choice radio
  ("3-5 years" checked), and the multiple-select (two credentials
  checked); report labels are clean question text. EEO selects,
  consent, resume untouched; `#btn-submit` never clicked.

## Verification

- `npm run check-test --workspace almost-apply` - 30 suites / 251 tests green
- `npm run check-types --workspace almost-apply` - clean
- `npm run check-duplicate-code` - 0 clones (also deduped two pre-existing
  spec clones in `scripts/` via shared `runHookProcess` +
  `overBudgetRepo` helpers so the gate stays green)
- Backend `uv run python scripts/verify_all.py` - see commit notes
- Live browser runs on real Workable + Greenhouse + Lever pages - see above

## Commits

- feat commit (loop iteration 1): Workable board driver + specs + docs
- bookkeeping commit: loop doc + hill/index/skill updates
- this iteration: greenhouse/lever e2e specs + shared harness +
  live-board-check.mjs + loop doc update
