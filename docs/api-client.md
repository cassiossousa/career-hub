# apiClient design notes

Why `apps/job-tracker/src/services/api/client.ts` looks the way it does, and
which production HTTP clients it was modeled on. Read this before changing the
error taxonomy, headers, or transport.

## Context

`apiClient` is the app's only HTTP transport: a dependency-free `XMLHttpRequest`
wrapper that every service module (`apiFetch.ts` and friends) goes through.
Two constraints shaped the design:

- **MSW interception.** XHR is intercepted by `msw/browser` in the app and
  `msw/node` in Jest with the same handler definitions, so demo mode and specs
  exercise the real transport path. Switching to `fetch` would change what MSW
  has to intercept (see <https://mswjs.io/docs/comparison> for why MSW is the
  sanctioned mock layer over nock, which misses undici-based fetch).
- **Frozen env config.** `API_URL`/`API_KEY` come from build-time `VITE_*`
  vars resolved once at module load (`src/app/env.ts` + `src/app/mockApi.ts`
  demo/live boundary). That is why the client is a **config-injected factory**
  rather than reading env internally — the pattern every major client uses:

  | Client      | Factory/entry point                                                     | Source                                                        |
  | ----------- | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
  | axios       | `axios.create(config)`                                                  | <https://github.com/axios/axios> (`lib/core/`)                |
  | ofetch      | `createFetch(globalOptions)` / `$fetch.create(defaults)`                | <https://github.com/unjs/ofetch> (`src/fetch.ts`)             |
  | openai-node | `new OpenAPI({ baseURL, apiKey })`, errors via `APIError.generate(...)` | <https://github.com/openai/openai-node> (`src/core/error.ts`) |
  | ky          | `ky.create(options)`, errors under `source/errors/`                     | <https://github.com/sindresorhus/ky>                          |

  `createApiClient({ apiUrl, apiKey })` lets specs exercise live-mode branches
  (auth header, foreign `apiUrl` origin) without module resets or module mocks —
  `jest.doMock`/`replaceProperty` on internal modules is banned by
  `@cassioss/no-internal-module-mocks`.

## Error taxonomy (ky/ofetch/openai pattern)

Three sibling `Error` subclasses, each with a type-guard predicate — the same
shape as ky's `KyError`/`HTTPError`/`NetworkError` and ofetch's single
`FetchError` over a request context:

| Class              | Meaning                                                                       | Carries                                              |
| ------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| `ApiErrorWrapper`  | Server answered with a well-formed `{error:{code,message,details?}}` envelope | `code`, `message`, `details`, `status`               |
| `HttpError`        | Server answered but the body was not a usable envelope                        | `status`, `message` = `Request failed with status N` |
| `UnreachableError` | No HTTP response at all (DNS, offline, CORS, status 0)                        | fixed message                                        |

- `isApiError` / `isHttpError` / `isUnreachableError` are `instanceof` guards.
  ky additionally brand-checks guards for cross-realm safety
  (`source/utils/type-guards.ts`); rejected here — this is a single-realm SPA.
- `status` on both HTTP errors mirrors openai-node's `APIError.status` and
  ofetch's `FetchError.status` getter; consumers can branch on it without
  parsing the message.
- Envelope narrowing happens in `isApiErrorPayload` before constructing
  `ApiErrorWrapper` — same defensive read openai-node does in
  `APIError.generate` (`errorResponse?.['error']`) and ofetch does when
  building `FetchError` from `ctx.response._data`. Without it, a malformed
  envelope (`{"error": null}`, missing fields) produced a broken
  `ApiErrorWrapper` — and for `null` specifically a `TypeError` thrown inside
  the XHR `load` listener that left the returned promise **pending forever**.

## Response mapping (axios `settle` pattern)

`toRequestError(status, data)` is the pure decision seam — the equivalent of
axios's `lib/core/settle.js`, which maps `(status, response)` to
resolve/reject and is unit-tested directly. Ours stays module-private; the
spec covers it end-to-end through MSW, which is stronger evidence anyway.

- 2xx → `{ data }` with `JSON.parse` best-effort (`parseBody` returns `null`
  for empty/malformed bodies — the API is JSON-only, so no content-type
  sniffing like ofetch's `detectResponseType`).
- Non-2xx → `toRequestError`: envelope → `ApiErrorWrapper`, otherwise
  `HttpError`.
- `xhr.status === 0` and the `error` event → `UnreachableError`.

## Headers (ofetch semantics)

- `Accept: application/json` on every request.
- `Content-Type: application/json` **only when a body is sent** — ofetch sets
  content type only for JSON-serializable bodies (`src/fetch.ts`); sending it
  on bodyless GET/DELETE was noise.
- `Authorization: Bearer <apiKey>` only when `apiKey` is non-empty (mock mode
  passes `''`).

## Deliberately rejected

- **Retry** — ofetch/ky retry inside the client; ours would double-retry on
  top of react-query's own retry policy in `apiFetch.ts` consumers.
- **Timeout** — ky/ofetch/openai all have one; ours doesn't. Adding `xhr.timeout`
  is easy but untestable without an injectable clock, and the envelope-narrowing
  fix removed the only known hang. Deferred until a caller needs it.
- **Per-status error subclasses** — openai-node generates `BadRequestError`,
  `RateLimitError`, etc. because its SDK surface exposes them; our envelope
  `code` already discriminates (`not_found`, `rate_limited`, ...) and
  `HttpError.status` covers the non-envelope case.
- **`request`/`response` objects on errors** — ky/ofetch attach them; XHR
  exposes neither a `Request` nor a `Response`, so `status` is the useful
  context we keep.

## Extending

New failure mode → new `Error` subclass + `is*` guard + a row in the spec's
guard matrix + a helper in `src/test/apiError.ts` if specs need to assert it.
The spec (`client.spec.ts`) is the reference for transport-layer tests: it
asserts request shape, response mapping, and the full error contract — not the
mock layer's domain behavior.
