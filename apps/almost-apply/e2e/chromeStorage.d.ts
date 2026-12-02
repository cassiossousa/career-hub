/** Minimal chrome.storage typing for service-worker/page evaluate callbacks. */
interface E2eStorageArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

declare global {
  interface Window {
    chrome: {
      storage: { local: E2eStorageArea; session: E2eStorageArea };
    };
  }
}

export type { E2eStorageArea };
