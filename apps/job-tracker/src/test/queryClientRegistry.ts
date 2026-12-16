import type { QueryClient } from '@tanstack/react-query';

const clients = new Set<QueryClient>();

const DRAIN_TIMEOUT_MS = 10_000;
const DRAIN_POLL_MS = 10;

export function registerQueryClient(client: QueryClient): void {
  clients.add(client);
}

/**
 * Waits until every tracked query client has no in-flight requests.
 *
 * Specs that finish while a react-query fetch is still pending leave an XHR
 * that can be intercepted after the file's MSW server closes; MSW's
 * 'error' onUnhandledRequest strategy then throws inside the interceptor,
 * surfacing as an unhandled rejection that fails the whole Jest run. The
 * afterEach hook runs while this file's server is still listening, so
 * draining here keeps every request inside its own file's mock lifetime.
 */
export async function drainQueryClients(): Promise<void> {
  const deadline = Date.now() + DRAIN_TIMEOUT_MS;
  // Yield once so fetches scheduled through microtasks/macrotasks register
  // as in-flight before the first pending check.
  await new Promise((resolve) => setTimeout(resolve, 0));
  for (;;) {
    let pending = 0;
    for (const client of clients) {
      pending += client.isFetching() + client.isMutating();
    }
    if (pending === 0) return;
    if (Date.now() >= deadline) {
      throw new Error(
        `drainQueryClients: ${pending} request(s) still in flight ` +
          `${DRAIN_TIMEOUT_MS}ms after the test ended`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, DRAIN_POLL_MS));
  }
}
