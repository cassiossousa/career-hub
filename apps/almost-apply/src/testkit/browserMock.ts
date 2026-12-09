/**
 * jest moduleNameMapper target for 'wxt/browser' - mapped in jest.config.cjs
 * so every spec gets the mock without per-file jest.mock boilerplate (the
 * factory form hits TDZ when the spec's import chain requires wxt/browser
 * before the testkit binding initializes).
 *
 * The harness is registered lazily: installBoundedFillLifecycle assigns
 * mockBrowserState.harness, and the jest.fn callbacks below dereference it
 * at call time (tests), never at module-eval time.
 */
import type { BoundedFillHarness, SentMessage } from './boundedFillE2e';

export const mockBrowserState: { harness: BoundedFillHarness | null } = {
  harness: null,
};

function requireHarness(): BoundedFillHarness {
  const harness = mockBrowserState.harness;
  if (harness === null) {
    throw new Error('wxt/browser mock used before installBoundedFillLifecycle');
  }
  return harness;
}

export const browser = {
  runtime: {
    sendMessage: jest.fn((message: SentMessage) => {
      const harness = requireHarness();
      harness.messages.push(message);
      if (message.type === 'aa:get-active-fill') {
        return Promise.resolve(harness.activeFill);
      }
      return Promise.resolve(undefined);
    }),
  },
  storage: {
    local: {
      get: jest.fn((key: string) =>
        Promise.resolve({ [key]: requireHarness().storage.get(key) }),
      ),
      set: jest.fn((items: Record<string, unknown>) => {
        const harness = requireHarness();
        for (const [k, v] of Object.entries(items)) {
          harness.storage.set(k, v);
        }
        return Promise.resolve();
      }),
    },
  },
};
