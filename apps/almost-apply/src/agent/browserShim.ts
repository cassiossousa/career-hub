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

function sendMessage(message: Record<string, unknown>): Promise<unknown> {
  if (message.type === 'aa:get-active-fill') {
    return scope.aaGetActiveFill?.() ?? Promise.resolve(undefined);
  }
  if (message.type === 'aa:report') {
    return (
      scope.aaReport?.(message.runId as number, message.report) ??
      Promise.resolve(undefined)
    );
  }
  return Promise.resolve(undefined);
}

// Boundary overrides are an extension-options feature; the agent always
// runs on compiled defaults, so every storage read is empty and writes
// are dropped.
const storageArea = {
  get: (_keys?: unknown) => Promise.resolve({}),
  set: (_items?: unknown) => Promise.resolve(),
  remove: (_keys?: unknown) => Promise.resolve(),
};

export const browser = {
  runtime: { sendMessage },
  storage: { local: storageArea, session: storageArea },
};
