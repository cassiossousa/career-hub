---
name: clean-frontend-change
description: Enforces vertical slice architecture, small diffs, strict TypeScript compliance, and deterministic CLI verification when creating or modifying front-end features.
---

# Clean Front-End Change Workflow

Follow this exact 4-step protocol whenever implementing a feature or bugfix:

## Step 1: Inspect Existing Primitives First

Before creating any new component, hook, or utility:

1. Search `apps/professional-portfolio/src/components/`, `apps/professional-portfolio/src/services/`, and `apps/professional-portfolio/src/app/` for existing primitives.
2. Check `package.json`-do NOT add new dependencies when existing utilities or native Web APIs suffice.
3. Respect enforced boundaries: features under `apps/professional-portfolio/src/features/` must not import sibling features, and `apps/professional-portfolio/src/components/` must not import features or services (`apps/professional-portfolio/src/architecture.spec.ts` fails otherwise).

## Step 2: Keep Diffs Small & Vertically Bounded

1. Touch the minimum number of files required. Avoid drive-by rewrites of unrelated files.
2. Keep UI components under **150 lines**. Extract pure business logic and data transformations into `apps/professional-portfolio/src/services/` or `apps/professional-portfolio/src/domain/`-style pure functions so they can be tested without mounting React.
3. Explicitly type all function return values and error states.

## Step 3: Write Falsifiable Tests

1. Test behavior and state transitions, not internal implementation details.
2. Include edge-case inputs (empty arrays, nullish fields, network failures) or `fast-check` property assertions for data transformations.

## Step 3.5: Component Extraction & Promotion (big-tech doctrine)

Distilled from Shopify Polaris, Atlassian ADS, Adobe React Aria/Spectrum, Mercari, Doist, GovTech Isomer, Vercel composition guidance, and the headless-component pattern. Full rule list with citations lives in `ui-ux-guidelines` §13.8-10 + its "Component reuse & promotion governance" source corpus; the promotion mechanics:

1. **Two-consumer gate (hard rule).** Nothing enters `packages/ui` without a second real app-level consumer (today or concretely planned in the same change). Single-app components stay in `apps/*/src/components/` or `src/features/` - extraction without a second consumer is LOC-neutral at best and package surface debt at worst. Polaris's "used in production multiple times" beta requirement, applied locally (https://github.com/Shopify/polaris/blob/main/polaris.shopify.com/content/getting-started/components-lifecycle.mdx, https://ss-polaris.vercel.app/contributing/components).
2. **Labels-via-props.** ui components NEVER import app i18n or app stores/routers. Apps inject `messages.*`/options (existing `ResumePdfViewerLabels`, `LanguageSwitcher options` precedent). almost-apply mounts no provider - literals are fine there. Enforced by `scripts/check-ui-boundaries.mjs` (`npm run check-ui-boundaries`). Sources: React Aria customization (https://react-aria.adobe.com/customization), Atlassian ADS composition (https://atlassian.design/get-started/develop/composition/), Mercari rebuild (https://engineering.mercari.com/en/blog/entry/20250624-the-story-behind-mercari-design-system-rebuild/).
3. **Composition over prop overload.** Reject flag soup, single-caller props, and all-or-nothing render props. Slot litmus test: "when the slot is supplied, what shared machinery remains?" If only a thin wrapper remains, split into separate components instead of adding a slot. Sources: Isomer prop-overload catalog (https://github.com/opengovsg/isomer/blob/5307102d/.claude/skills/isomer-conventions/conventions/react-new-component-over-prop-overload.md), Vercel composition patterns (https://vercel.com/academy/nextjs-foundations/component-composition-patterns), Carson Ye (https://carsonye.com/articles/design-patterns-for-building-reusable-library/).
4. **Atomic layering.** Promote atoms/molecules (chips, dialogs, feedback, layout chrome, generic editors). Keep organisms (domain forms, tables, pipelines, document editors) app-local even when large - Mercari's polymorphic-API failure mode (same Mercari source as #2) and Doist's module catalog (https://www.doist.dev/android_component_catalog/).
5. **Headless/logic seam.** Share hooks and pure helpers separately from chrome (`useReorderControls`, `useDocumentDraft` pattern). ui may host framework-agnostic hooks; never router- (`useBlocker`) or zustand-coupled ones. Sources: Martin Fowler headless component (https://martinfowler.com/articles/headless-component.html), React Aria Components RFC (https://github.com/adobe/react-spectrum/blob/main/rfcs/2023-react-aria-components.md), Workday compound components (https://canvas.workday.com/get-started/for-developers/documentation/creating-compound-components).
6. **Lifecycle honesty.** New ui exports are alpha: colocated spec + a11y check + barrel export + a consumer in the same change (knip). They may be removed if their purpose proves unclear - don't accrete. Sources: Polaris lifecycle (same URL as #1), Kong design-system lessons (https://konghq.com/blog/engineering/lessons-learned-implementing-a-design-system).
7. **Discoverability.** Every promotion updates `packages/ui/components/index.ts` and gets cited (exemplar registry or `.agents/context/`) so the next agent finds it instead of rebuilding it (HubSpot lesson: https://hubspot.engineering/blog/how-to-gain-widespread-adoption-of-your-design-system/).
8. **Module boundary.** `apps/*/src/components` = app atoms; `packages/ui/components` = cross-app molecules. Do not blur the line in either direction. Enforced by `scripts/check-ui-boundaries.mjs`. Sources: Mercari rebuild (same URL as #2), wolf-tech shared-component patterns (https://wolf-tech.io/blog/front-end-react-patterns-for-large-shared-components), Atlassian ADS primitives overview (https://atlassian.design/components/primitives/overview/about).

## Step 4: Execute Deterministic Gates (Mandatory)

Run the automated verification pipeline and resolve all failures before responding:

```bash
npm run verify:all
```

For changes touching runtime behavior, routing, styling, or dependencies, also run the deep gate (requires `npx playwright install chromium` once per machine):

```bash
npm run audit:deep
```

`audit:deep` adds dependency-cruiser arch checks, the Jest boundary spec, Playwright smoke + WCAG AA audits plus resilience specs (`apps/professional-portfolio/e2e/`: storage faults, offline navigation, 360px/pt-BR overflow) and pixel-level visual regression (`visual.spec.ts`, platform-suffixed baselines under `apps/professional-portfolio/e2e/visual.spec.ts-snapshots/`), a production-build MemLab leak check, and Lighthouse CI budgets. `verify:all` also enforces gzip bundle budgets via `npm run check:bundle`, jscpd clone detection via `npm run check:clones`, and a production-only `npm audit` gate via `npm run check:audit`. ESLint applies `strictTypeChecked` plus sonarjs complexity, check-file naming, no-barrel-files, and `eslint-plugin-security` rules to `apps/professional-portfolio/src`; external data must be narrowed with runtime type guards, never `as` casts. Web Storage is only reachable through `apps/professional-portfolio/src/app/storage.ts`. CI runs `verify:all`, the e2e job (Playwright + Lighthouse), and incremental mutation testing on PRs; pre-commit runs lint-staged and pre-push runs `npm run verify:push`.
