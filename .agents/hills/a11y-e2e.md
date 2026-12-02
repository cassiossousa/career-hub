---
hill: a11y-e2e
area: e2e/visual specs, both apps
last-measured: 2026-12-02 @ baseline-2026-12-02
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
npm run audit:deep
```

## Target

All e2e specs green on the host platform; axe clean on every route; visual
baselines regenerated for BOTH win32 (local) and linux (Playwright
container `mcr.microsoft.com/playwright:v1.65.1-noble`) when render output
changes — same PR as the visual change, or `no-visual-change` commit marker
for pixel-neutral refactors.

## Integrity rules

- Baselines are platform-suffixed and only valid in the environment that
  produced them — never commit baselines from another OS; never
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
`audit:deep` memlab, and the container half of `update:visual-baselines`.

## Loop log

| Date | HEAD | Metric before→after | Change | Outcome |
| ---- | ---- | ------------------- | ------ | ------- |
