# Hill-climb loop - 2026-12-30 (neighbors-as-good-examples)

Branch `hill/neighbors-exemplars` off `main`. Single-hill loop:
measure → one bounded batch → record.

| Hill                          | Metric before→after | Outcome                                                                                                                                                                                               | Commit  |
| ----------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| `neighbors-as-good-exemplars` | 49 → 57 verified    | climbed (+8): lint-plan builders, job-tracker URL-filter + locale-matrix e2e, portfolio WCAG-smoke + deep-a11y e2e, site-mappers + resume-document services, i18n provider spec; orphans=0, areas=9/9 | 4cac044 |

## Batch rationale

Thinnest areas were `orchestrators` (3), `packages/i18n` (3),
`apps/professional-portfolio` (4), and `e2e` (4). The +8 batch aimed at
those, preferring files that encode a reusable _pattern_ over files that
merely exist:

- `orchestrators/lint-plan` - lint suites as typed plan builders over the
  shared job constructors, with the per-tool timeout budget rationale
  documented inline.
- `e2e/job-tracker-url-filters` - router-state e2e reference: deep-link
  hydration, storage persistence across reload, back/forward restore,
  invalid-param normalization.
- `e2e/portfolio-wcag-smoke` - route-coverage-driven WCAG 2.2 AA smoke
  with `page.route('**/api/**', abort)` so results never depend on
  upstream availability.
- `e2e/job-tracker-locale-matrix` - locale x viewport matrix generated
  from data, asserting render + no horizontal overflow.
- `e2e/portfolio-deep-a11y` - landmark/single-h1/heading-order
  invariants beyond axe, iterated over the shared route list.
- `portfolio/site-mappers` - pure API-document-to-view mapping with
  locale-aware period formatting and malformed-date fallbacks.
- `portfolio/resume-document` - resume PDF composition as a pure
  function with topic-based project opt-in filtering.
- `i18n/provider-spec` - provider spec via injected storage/dictionary
  config; proves locale switching without touching real localStorage.

## Integrity check

- All 8 entries have `why` >= 20 chars naming the concrete property.
- Citations appended in the same commit: `monorepo.md` (orchestrators +
  e2e ids), `portfolio-app.md`, `i18n-package.md`.
- No vendored/generated/snapshot/locale-dictionary files registered.
- `verify.mjs`: `file=57 verified=57 repo-missing=0 broken=0 link=0
orphans=0 areas=9/9`.

## Notes

- Pre-commit ran prettier over the touched files; registry still
  verifies green post-format.
- Uncommitted `.standards` submodule drift on this branch is residue
  from the anti-failure-masking epic (consumer propagation), unrelated
  to this loop - deliberately not staged.
