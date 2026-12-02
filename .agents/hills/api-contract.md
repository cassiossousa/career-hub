---
hill: api-contract
area: apps/job-tracker ↔ job-tracker-api
last-measured: 2026-12-02 @ baseline-2026-12-02
---

# API ↔ MSW ↔ OpenAPI contract

## Baseline (2026-12-02)

58 `apiClient` call sites / 57 routes mocked; 65 MSW handlers match
`contract/openapi.json`; generated client `src/services/api/generated/
openapi.ts` fresh vs sibling `job-tracker-api` checkout.

## Fitness command

```bash
npm run check:api-mocks
npm run check:mock-contract
npm run check:api-contract --workspace job-tracker   # needs ../job-tracker-api
```

## Target

All three checks green; generated artifacts regenerated via
`npm run sync:api-contract --workspace job-tracker` whenever the backend
API surface changes (never hand-edit `contract/openapi.json` or
`generated/openapi.ts`).

## Integrity rules

- Handler EXISTENCE ≠ behavior — a hollow handler that returns `{}`
  satisfies the gate while breaking the app. Specs are the real check;
  new handlers must return contract-shaped fixtures from `src/mocks/data.ts`.
- `check:api-contract` drift is fixed by re-running sync + committing the
  generated diff — never by editing generated files.
- Demo-mode safety boundary is sacred: MSW catch-all must keep failing
  unmocked `/api/*` in demo mode.

## Environment

Local + sibling `job-tracker-api` checkout for the freshness check.

## Loop log

| Date       | HEAD    | Metric before→after                                    | Change                                                   | Outcome |
| ---------- | ------- | ------------------------------------------------------ | -------------------------------------------------------- | ------- |
| 2026-12-02 | 2b1f445 | 58 call sites / 57 routes; 65 handlers; contract fresh | all three checks green vs sibling checkout — verify only | passing |
