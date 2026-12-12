/**
 * jest moduleNameMapper target for 'wxt/browser' - mapped in jest.config.cjs
 * so every spec gets the mock without per-file jest.mock boilerplate (the
 * factory form hits TDZ when the spec's import chain requires wxt/browser
 * before the testkit binding initializes).
 *
 * Two modes, fake-browser style (@webext-core/fake-browser):
 * - harness mode: installBoundedFillLifecycle assigns mockBrowserState.harness
 *   and storage.local/sendMessage delegate to it (bounded-fill e2e specs).
 * - ui mode: installUiSpecBrowserLifecycle resets mockBrowserState.ui per test
 *   - in-memory storage.local/session Maps, a spec-set sendMessage handler,
 *   permissions.request, tabs.create, runtime.openOptionsPage.
 *
 * All jest.fn callbacks dereference state at call time (tests), never at
 * module-eval time.
 */
import type { ActiveFill } from '../api/activeFill';

export interface SentReport {
  done?: boolean;
  pageCount?: number;
  blocker?: string;
  filled?: Array<{ key: string; label: string }>;
  missed?: Array<{ key: string; label: string; reason?: string }>;
}

export interface SentMessage {
  type: string;
  report?: SentReport;
}

export interface BoundedFillHarness {
  readonly messages: SentMessage[];
  readonly storage: Map<string, unknown>;
  activeFill: ActiveFill | null;
  reports(): SentReport[];
  reset(): void;
}

type SendMessageHandler = (
  message: SentMessage & Record<string, unknown>,
) => unknown;

export interface UiBrowserState {
  /** storage.local backing store for UI-level specs. */
  readonly local: Map<string, unknown>;
  /** storage.session backing store (activeFill lives here). */
  readonly session: Map<string, unknown>;
  /** Per-test aa:* message router; null resolves undefined. */
  sendMessageHandler: SendMessageHandler | null;
  /** Result for browser.permissions.request. */
  permissionsResult: boolean;
}

export const mockBrowserState: {
  harness: BoundedFillHarness | null;
  ui: UiBrowserState;
} = {
  harness: null,
  ui: {
    local: new Map(),
    session: new Map(),
    sendMessageHandler: null,
    permissionsResult: true,
  },
};

function localStore(): Map<string, unknown> {
  return mockBrowserState.harness?.storage ?? mockBrowserState.ui.local;
}

function storageArea(store: () => Map<string, unknown>) {
  return {
    get: jest.fn((key: string) => Promise.resolve({ [key]: store().get(key) })),
    set: jest.fn((items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) store().set(k, v);
      return Promise.resolve();
    }),
    remove: jest.fn((key: string) => {
      store().delete(key);
      return Promise.resolve();
    }),
  };
}

export const browser = {
  runtime: {
    sendMessage: jest.fn((message: SentMessage) => {
      const harness = mockBrowserState.harness;
      if (harness !== null) {
        harness.messages.push(message);
        if (message.type === 'aa:get-active-fill') {
          return Promise.resolve(harness.activeFill);
        }
        return Promise.resolve(undefined);
      }
      const handler = mockBrowserState.ui.sendMessageHandler;
      // SentMessage is an interface (no index signature); the handler
      // contract wants the wider record shape real messages satisfy.
      return Promise.resolve(
        handler === null
          ? undefined
          : handler(message as SentMessage & Record<string, unknown>),
      );
    }),
    openOptionsPage: jest.fn(() => Promise.resolve()),
  },
  tabs: {
    create: jest.fn(() => Promise.resolve({ id: 1 })),
  },
  permissions: {
    request: jest.fn(() =>
      Promise.resolve(mockBrowserState.ui.permissionsResult),
    ),
  },
  storage: {
    local: storageArea(localStore),
    session: storageArea(() => mockBrowserState.ui.session),
  },
};
