---
hill: ui-ux-guidelines
area: .agents/skills/ui-ux-guidelines + all UI surfaces
last-measured: ef596f1 @ 2026-12-27
---

# UI/UX guidelines - improve the skill AND execute it

## Baseline

`.agents/skills/ui-ux-guidelines/SKILL.md` is the monorepo's UI/UX
constitution (evidence-based, ~14 sections + §14 pre-ship checklist,
cited sources). It is mandatory for any UI/UX change but has no fitness
measure of its own - rules can drift from the codebase, and violations
are only caught reactively.

## Fitness command

```bash
# audit pass: walk the skill's checklist sections against the codebase
# (manual/agent-driven - there is no automated checker)
grep -rn "outline: 'none'\|outline:none\|tabIndex={-1}\|aria-hidden" \
  apps/*/src packages/ui --include='*.tsx' | head -50
npm run check-test --workspace professional-portfolio   # component specs incl. expectNoA11yViolations
```

## Target

**Two duties every loop:**

1. **Improve the skill** - add at least one new evidence-based rule or
   tighten an existing one (with source citation, matching the skill's
   style), OR prune a rule the codebase proves obsolete.
2. **Execute it** - pick one checklist area and audit the codebase
   against it; fix real violations found (small diffs, ui-ux-guidelines
   §14 checklist before finishing).

## Integrity rules

- New rules must cite a source like existing entries - no taste-based
  additions; every rule states the measurable violation it prevents.
- Never weaken the skill's "violations are bugs" stance or remove the
  mandatory-consult requirement.
- UI fixes follow `clean-frontend-change` + `ui-ux-guidelines` §14;
  visual-render changes require same-PR baseline regeneration for BOTH
  win32 (local) and linux (Playwright container) or a `no-visual-change`
  commit marker for pixel-neutral refactors - never blanket-update
  snapshots.
- i18n: all user-facing strings via dictionaries (en + pt-BR +
  `types/i18n.ts` in sync) - `check-translation-usage` gates dead keys.

## Environment

Local.

## Loop log

| Date       | HEAD    | Metric before→after                   | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Outcome  |
| ---------- | ------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 2026-12-02 | 2b1f445 | hill registered                       | not executed this loop - deferred to next loop                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | deferred |
| 2026-12-11 | fe4cb06 | +1 rule, 0 violations                 | added WCAG 2.5.1/2.5.7 gesture-alternative rule (SKILL.md §9 item 11, cited); executed it: audited all drag/gesture impls repo-wide - EntryReorder keyboard reorder OK, ApplicationBoard drag has status-select path, no violations; fitness grep sweep (outline:none/tabIndex/aria-hidden) clean - all hits are skip-link targets or decorative aria-hidden                                                                                                                                                                                                                                                                                                                                                                   | climbed  |
| 2026-12-17 | 0b63d53 | +1 rule tightened, 0 violations       | tightened §9.3 screen-reader rule: icon-only controls put the accessible name on the control (`aria-label`), glyph stays decorative (WCAG 4.1.2 cited); executed §7.4 empty-state audit - JobList distinguishes filtered-empty + offers clear-filters, ApplicationList has no narrowing filters (view mode only), applications noApplications is never-had-data; §9.8 gesture alternatives re-audited clean (EntryReorder icon-buttons all labelled)                                                                                                                                                                                                                                                                           | climbed  |
| 2026-12-18 | pending | +1 rule tightened, 1 violation fixed  | §13 Component API audit: forms §6 (error+helperText+labels all compliant), §11 perf (skeletons present, no raw img), §12 tables (MUI semantics, th-scope clean), IconButton audit clean. Tightened §13.1: `!important` banned in app code (sx outranks MUI mixin/breakpoint rules) with two documented exceptions (AppErrorBoundary theme-broken fallback, print/global style blocks). Fixed real violation: portfolio Navbar Toolbar `minHeight: '80px !important'` → plain sx (cascade-identical; MUI 9.6 mixins.toolbar media rules lose to later-inserted sx). Raw `<button>` audit found only the sanctioned error-boundary exception                                                                                     | climbed  |
| 2026-12-21 | d4a25e5 | +1 rule tightened, 4 violations fixed | §10.6 RTL audit: physical `ml/mr/pl/pr/left/right` sweep across app code. Tightened §10.6 to name concrete logical props (`marginInlineStart` etc., `ms/me/ps/pe`, CSS `margin-inline-*`) + "push to end" = `marginInlineStart: 'auto'`, with explicit exemption for physical-coordinate geometry (PDF page margins/rulers in `ResumePdfViewer/*`). Fixed 4 real violations: AccordionSection count gap `ml:0.5`, HubItemUi delete `ml:'auto'`, FollowUpsCard `pl:0`, NavbarSections hamburger `ml:-1` → all logical props, pixel-neutral in LTR. §6.9 autocomplete audit clean (ManualJobForm uses tokens throughout); §6.4 onBlur audit clean (zero hits); §11.5 img audit clean (only FlagIcon, decorative SVG, fixed dims) | climbed  |
| 2026-12-22 | 4219d2f | +2 rules tightened, 1 violation fixed | §7 async-states + §9.5 motion audit. Tightened §7.2: loading primitives must come from packages/ui Feedback.tsx (role=status/aria-live/label built in); hand-rolled spinners only where @career-hub/ui/components is unimportable (almost-apply/React 19) with inline role+aria-live+name. Tightened §9.5: CSS motion is globally clamped by the MuiCssBaseline prefers-reduced-motion override in theme/components.ts; JS-driven motion (WAAPI/rAF/JS timers) must matchMedia-gate itself. Violation fixed: almost-apply LoadingScreen bare CircularProgress → role=status + aria-live + aria-label                                                                                                                           | climbed  |
| 2026-12-27 | ef596f1 | +1 rule tightened, 0 violations       | §5.1 touch-target/pointer audit. Tightened §5.1: pointer-gesture-only controls (HTML5 drag, path gestures) need a tap/keyboard path gated on a pointer media query, and `(pointer: coarse)` vs `(any-pointer: coarse)` is a deliberate primary-vs-hybrid choice (MDN + WCAG 2.5.1/2.5.7 cited). Executed against the EntryReorder surface added for touch reorder (#135): MoveButtons are aria-labelled IconButtons gated on `(pointer: coarse)`, the drag handle keeps its ArrowUp/ArrowDown keyboard path, DeleteRowButton is labelled - all §5/§9.8 compliant; noted `(pointer: coarse)` hides the buttons on touch-screen laptops (primary pointer is fine) - accepted tradeoff, keyboard path still covers reorder        | climbed  |
