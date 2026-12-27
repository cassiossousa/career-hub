import type { browser } from 'wxt/browser';

const PAGE_URL = 'https://perfil.vagas.solides.com.br/curriculo?vacancyId=1';

jest.mock('wxt/browser', () => ({
  browser: {
    runtime: { sendMessage: jest.fn(() => Promise.resolve(null)) },
    storage: {
      local: { get: jest.fn(() => Promise.resolve({})), set: jest.fn() },
    },
  },
}));

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
type AddEventListener = (
  type: string,
  listener: () => void,
  options?: { once?: boolean },
) => void;

interface FakeDocument {
  readyState: string;
  addEventListener: AddEventListener;
  addedListeners: Parameters<AddEventListener>[];
}

interface FakeWindow {
  location: { href: string; host: string };
}
// jscpd:ignore-end

function fakeDocument(readyState: string): FakeDocument {
  const addedListeners: Parameters<AddEventListener>[] = [];
  return {
    readyState,
    addedListeners,
    addEventListener: (type, listener, options) => {
      addedListeners.push([type, listener, options]);
    },
  };
}

function installPageGlobals(doc: FakeDocument): void {
  const win: FakeWindow = {
    location: { href: PAGE_URL, host: 'perfil.vagas.solides.com.br' },
  };
  Object.defineProperty(globalThis, 'document', {
    value: doc,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: win,
    configurable: true,
    writable: true,
  });
}

async function loadFillEntry(
  doc: FakeDocument,
): Promise<jest.MockedFunction<typeof browser.runtime.sendMessage>> {
  jest.resetModules();
  installPageGlobals(doc);
  await import('./fillEntry');
  const mod = await import('wxt/browser');
  return jest.mocked(mod.browser.runtime.sendMessage);
}

describe('fillEntry', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('installs the start-fill hook on globalThis', async () => {
    await loadFillEntry(fakeDocument('complete'));
    const scope = globalThis as typeof globalThis & {
      almostApplyStartFill?: unknown;
    };
    expect(typeof scope.almostApplyStartFill).toBe('function');
  });

  it('defers the fill to DOMContentLoaded while the document is loading', async () => {
    const doc = fakeDocument('loading');
    const sendMessage = await loadFillEntry(doc);

    expect(doc.addedListeners).toEqual([
      ['DOMContentLoaded', expect.any(Function), { once: true }],
    ]);
    expect(sendMessage).not.toHaveBeenCalled();

    doc.addedListeners[0]?.[1]?.();
    await Promise.resolve();
    expect(sendMessage).toHaveBeenCalledWith({ type: 'aa:get-active-fill' });
  });

  it('starts the fill immediately on an already-loaded document', async () => {
    const doc = fakeDocument('complete');
    const sendMessage = await loadFillEntry(doc);

    expect(doc.addedListeners).toEqual([]);
    await Promise.resolve();
    expect(sendMessage).toHaveBeenCalledWith({ type: 'aa:get-active-fill' });
  });
});
