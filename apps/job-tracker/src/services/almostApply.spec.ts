import {
  isExtensionBridgeAvailable,
  requestExtensionFill,
} from './almostApply';

const EXTENSION_ID = 'dgaifoepokciogppkichfcbmklfcpgah';

function stubChrome(sendMessage: unknown): void {
  Object.defineProperty(globalThis, 'chrome', {
    value: { runtime: { sendMessage } },
    configurable: true,
    writable: true,
  });
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'chrome');
  jest.restoreAllMocks();
});

describe('almostApply bridge', () => {
  it('reports unavailable when chrome.runtime.sendMessage is absent', () => {
    expect(isExtensionBridgeAvailable()).toBe(false);
  });

  it('reports unavailable when sendMessage is not a function', () => {
    stubChrome('nope');
    expect(isExtensionBridgeAvailable()).toBe(false);
  });

  it('reports unavailable when chrome.runtime is absent', () => {
    Object.defineProperty(globalThis, 'chrome', {
      value: {},
      configurable: true,
      writable: true,
    });
    expect(isExtensionBridgeAvailable()).toBe(false);
  });

  it('fails the claim when the bridge is unavailable', async () => {
    const result = await requestExtensionFill(3);
    expect(result).toEqual({
      ok: false,
      error: 'extension bridge unavailable',
    });
  });

  it('sends aa:claim to the pinned extension id', async () => {
    const sendMessage = jest.fn().mockResolvedValue({ run: { id: 3 } });
    stubChrome(sendMessage);

    expect(isExtensionBridgeAvailable()).toBe(true);
    const result = await requestExtensionFill(3);

    expect(result).toEqual({ ok: true });
    expect(sendMessage).toHaveBeenCalledWith(EXTENSION_ID, {
      type: 'aa:claim',
      runId: 3,
    });
  });

  it('surfaces extension-side errors', async () => {
    stubChrome(jest.fn().mockResolvedValue({ error: 'no submit boundary' }));
    const result = await requestExtensionFill(3);
    expect(result).toEqual({ ok: false, error: 'no submit boundary' });
  });

  it('falls back to a generic error when the response error is not a string', async () => {
    stubChrome(jest.fn().mockResolvedValue({ error: 42 }));
    const result = await requestExtensionFill(3);
    expect(result).toEqual({ ok: false, error: 'extension claim failed' });
  });

  it('treats responses without an error field as success', async () => {
    stubChrome(jest.fn().mockResolvedValue(null));
    const result = await requestExtensionFill(3);
    expect(result).toEqual({ ok: true });
  });

  it('surfaces transport errors (extension not installed)', async () => {
    stubChrome(
      jest.fn().mockRejectedValue(new Error('Could not establish connection')),
    );
    const result = await requestExtensionFill(3);
    expect(result).toEqual({
      ok: false,
      error: 'Could not establish connection',
    });
  });

  it('stringifies non-Error transport failures', async () => {
    stubChrome(jest.fn().mockRejectedValue('socket hangup'));
    const result = await requestExtensionFill(3);
    expect(result).toEqual({ ok: false, error: 'socket hangup' });
  });
});
