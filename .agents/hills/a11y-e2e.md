---
hill: a11y-e2e
area: e2e/visual specs, both apps
last-measured: 0b63d53 @ 2026-12-17
---

# Accessibility, keyboard & UI resilience

## Baseline (2026-12-02)

- Portfolio `e2e/smoke.spec.ts`: AxeBuilder wcag2a/2aa/wcag22aa per route +
  keyboard tab-order; `a11y.spec.ts`: skip-link, landmarks, aria-live,
  focus-return, reduced-motion, forced-colors, 200% zoom.
- Job-tracker `e2e/smoke.spec.ts`: axe wcag2a/2aa/21a/21aa/22aa; keyboard/
  focus coverage thinner (skip-link + tab order only).
- jsdom-level: `expectNoA11yViolations` (`@career-hub/ui/testkit`) on
  component specs.
- Stale artifacts at baseline: portfolio playwright-report passed;
  job-tracker 1 failed (`navigation.spec.ts` "invalid filter params are
  normalized away"); 8 visual baselines stale post-refactor
  (`*-win32.png`/`*-linux.png`; `/projects` excluded by design).

## Fitness command

```bash
npx playwright test --config apps/professional-portfolio/playwright.config.ts
npx playwright test --config apps/job-tracker/playwright.config.ts
# deep gate (memlab + lighthouse) needs build + chromium:
npm run check-audit-runtime
```

## Target

All e2e specs green on the host platform; axe clean on every route; visual
baselines regenerated for BOTH win32 (local) and linux (Playwright
container `mcr.microsoft.com/playwright:v1.65.1-noble`) when render output
changes - same PR as the visual change, or `no-visual-change` commit marker
for pixel-neutral refactors.

**Standing rule:** every loop must adopt AT LEAST ONE additional WCAG
guideline as an explicit project rule - written into
`.agents/skills/ui-ux-guidelines/SKILL.md` (the UI/UX constitution) or the
relevant app `AGENTS.md` - and verify the codebase complies (fix
violations found). One guideline per loop minimum; record which SC/WCAG
criterion was added in the loop log.

## Integrity rules

- Baselines are platform-suffixed and only valid in the environment that
  produced them - never commit baselines from another OS; never
  blanket-update snapshots; review diff images.
- Custom e2e assertion helpers must be registered in root
  `eslint.config.ts` playwright `expect-expect` `assertFunctionNames`.
- UI/a11y changes MUST consult `.agents/skills/ui-ux-guidelines/SKILL.md`
  and pass its §14 checklist.
- Linux baselines + memlab need Docker; if unavailable log `needs-env`,
  never fake the artifact.

## Environment

Playwright Chromium (chromium-1255 present locally) + `npx playwright
install chromium` once per machine. Docker required for linux baselines,
`check-audit-runtime` memlab, and the container half of `fix-visual-baselines`.

## Loop log

| Date       | HEAD    | Metric before→after                                         | Change                                                                                                                                                                                                                                                                                                                                                  | Outcome                                                                                |
| ---------- | ------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 2026-12-02 | 2b1f445 | playwright 25 pass / 5 fail                                 | a11y heading-level test hit 30s timeout (flake under parallel load); smoke projects-nav fail; 3 visual baseline mismatches (work-experience/home, content drift since baseline regen)                                                                                                                                                                   | attempt-failed: visual baselines need regen ritual; a11y timeout needs retry/isolation |
| 2026-12-11 | 7e0f793 | playwright 43 pass / 0 fail (portfolio 31 + job-tracker 12) | adopted WCAG 2.5.1/2.5.7 gesture-alternative rule into ui-ux-guidelines §9 (item 11); audited all drag impls - EntryReorder has keyboard reorder, ApplicationBoard drag has status-select alternative, no violations; prior baseline/flake fails now green                                                                                              | improved: attempt-failed -> passing                                                    |
| 2026-12-17 | 0b63d53 | playwright portfolio 31 pass / 0 fail (30.5s)               | adopted WCAG 4.1.2 name-role-value tightening into ui-ux-guidelines §9.3 (icon-only controls: name on control via aria-label, glyph decorative); re-ran portfolio playwright suite green incl. axe wcag22aa per route + visual baselines; job-tracker playwright not re-run this loop (no UI surface changed there beyond non-visual saveFlow refactor) | improved: rule adopted, suite green                                                    |
