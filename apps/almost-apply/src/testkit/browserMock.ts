/**
 * jest.mock('wxt/browser') factory shared by the board e2e specs. Lives in
 * its own dependency-free module: the factory fires while the spec's other
 * imports are still evaluating, so it must not sit behind boundedFillE2e's
 * runBoundedFill import chain. The "mock" name prefix is required -
 * babel-plugin-jest-hoist only allows out-of-scope references prefixed
 * with `mock` inside mock factories.
 *
 * The harness is registered lazily: installBoundedFillLifecycle assigns
 * mockBrowserState.harness, and the jest.fn callbacks below dereference it
 * at call time (tests), never at factory time.
 */
import type { BoundedFillHarness, SentMessage } from './boundedFillE2e';

export const mockBrowserState: { harness: BoundedFillHarness | null } = {
  harness: null,
};

function requireHarness(): BoundedFillHarness {
  const harness = mockBrowserState.harness;
  if (harness === null) {
    throw new Error(
      'mockBrowserModule used before installBoundedFillLifecycle',
    );
  }
  return harness;
}

export function mockBrowserModule() {
  return {
    browser: {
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
    },
  };
}
