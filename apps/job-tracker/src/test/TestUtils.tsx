import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { ReactElement, ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { TranslationProvider } from '../i18n/Provider';
import { server } from '../mocks/server';
import type { ResponseParser } from '../services/api/apiFetch';
import { getJson, useApiQuery } from '../services/api/apiFetch';
import { registerQueryClient } from './queryClientRegistry';

export function createTestQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  registerQueryClient(client);
  return client;
}

let activeQueryClient: QueryClient;
let activeRoute = '/';

function TestProviders({ children }: { children: ReactNode }) {
  const router = createMemoryRouter([{ path: '*', element: <>{children}</> }], {
    initialEntries: [activeRoute],
  });
  return (
    <QueryClientProvider client={activeQueryClient}>
      <TranslationProvider>
        <RouterProvider router={router} />
      </TranslationProvider>
    </QueryClientProvider>
  );
}

export function renderWithProviders(
  ui: ReactElement,
  options?: { route?: string },
): ReturnType<typeof render> & { queryClient: QueryClient } {
  activeQueryClient = createTestQueryClient();
  activeRoute = options?.route ?? '/';
  const result = render(ui, { wrapper: TestProviders });
  return Object.assign(result, { queryClient: activeQueryClient });
}

export function ProvidersWrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      <TranslationProvider>{children}</TranslationProvider>
    </QueryClientProvider>
  );
}

export function ApiTestWrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

type MockMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const mockMethodHandlers = {
  get: http.get,
  post: http.post,
  put: http.put,
  patch: http.patch,
  delete: http.delete,
} as const;

export function mockApiJson(
  method: MockMethod,
  path: string,
  body: Parameters<typeof HttpResponse.json>[0],
  status = 200,
) {
  server.use(
    mockMethodHandlers[method](path, () => HttpResponse.json(body, { status })),
  );
}

/** Mocks a JSON endpoint and exposes the last request URL for assertions. */
export function mockApiCaptureJson(
  method: MockMethod,
  path: string,
  body: Parameters<typeof HttpResponse.json>[0],
): { requestUrl: () => string } {
  let requestUrl = '';
  server.use(
    mockMethodHandlers[method](path, ({ request }) => {
      requestUrl = request.url;
      return HttpResponse.json(body);
    }),
  );
  return { requestUrl: () => requestUrl };
}

const probeParser: ResponseParser<unknown> = { parse: (data) => data };
let fetchProbeHits = 0;

/** Counts requests to the probe endpoint; resets on each install. */
export function mockFetchProbe() {
  fetchProbeHits = 0;
  server.use(
    http.get('/api/fetch-probe', () => {
      fetchProbeHits += 1;
      return HttpResponse.json({ ok: true });
    }),
  );
}

export function fetchProbeCount(): number {
  return fetchProbeHits;
}

/** Unrelated query used to detect over-broad cache invalidation. */
export function useFetchProbe() {
  return useApiQuery(['fetch-probe'], () =>
    getJson('/api/fetch-probe', probeParser),
  );
}

export async function expectErrorWithRetry(message: string) {
  expect(await screen.findByText(message)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /retry/i }));
}

export function expectJobTitlesRendered() {
  expect(
    screen.getAllByText(/Frontend|Backend|Fullstack/).length,
  ).toBeGreaterThan(0);
}

export async function waitForQuerySuccess(isReady: () => boolean) {
  await waitFor(
    () => {
      expect(isReady()).toBe(true);
    },
    { timeout: 8000 },
  );
}

/** Awaits a rendered query hook settling into its error state. */
export async function expectQueryError(result: {
  current: { isError: boolean };
}) {
  await waitForQuerySuccess(() => result.current.isError);
}

/** Submits the rendered editor form and waits for the saved confirmation. */
export async function submitFormExpectingSaved(container: HTMLElement) {
  const form = container.querySelector('form');
  if (!form) throw new Error('expected editor form');
  fireEvent.submit(form);
  await waitFor(() => {
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
}
