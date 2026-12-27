/**
 * In-page stand-in for `wxt/browser`, swapped in by
 * scripts/build-agent-bundle.mjs when bundling the fill engine for the
 * apply-agent (Playwright) runner. The engine only touches
 * runtime.sendMessage and storage.local/session; messages are routed to
 * the `window.aa*` bridges the agent installs via exposeFunction, and
 * storage returns empty overrides - the same effective behavior as a
 * fresh extension install (compiled SubmitBoundarySpec defaults apply).
 */

interface AgentBridges {
  aaGetActiveFill?: () => Promise<unknown>;
  aaReport?: (runId: number, report: unknown) => Promise<unknown>;
}

const scope = globalThis as typeof globalThis & AgentBridges;

const absent = (): Promise<unknown> => Promise.resolve(undefined);

const messageHandlers: Record<
  string,
  (message: Record<string, unknown>) => Promise<unknown>
> = {
  'aa:get-active-fill': () => scope.aaGetActiveFill?.() ?? absent(),
  'aa:report': (message) =>
    scope.aaReport?.(message.runId as number, message.report) ?? absent(),
};

function sendMessage(message: Record<string, unknown>): Promise<unknown> {
  const handler = messageHandlers[String(message.type)];
  return handler?.(message) ?? absent();
}

// Boundary overrides are an extension-options feature; the agent always
// runs on compiled defaults, so every storage read is empty and writes
// are dropped. Extra call arguments are ignored by JS - the wxt/browser
// signatures stay source-compatible without declaring unused params.
const storageArea = {
  get: () => Promise.resolve({}),
  set: () => Promise.resolve(),
  remove: () => Promise.resolve(),
};

export const browser = {
  runtime: { sendMessage },
  storage: { local: storageArea, session: storageArea },
};
