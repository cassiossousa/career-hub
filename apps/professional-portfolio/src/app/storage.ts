export function storageGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

let storageWarned = false;

function warnStorageUnavailable(error: unknown): void {
  if (storageWarned) return;
  storageWarned = true;
  console.warn('Web Storage unavailable - values stay in memory.', error);
}

export function storageSetItem(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    warnStorageUnavailable(error);
  }
}

/** @internal Deletes a storage key; specs exercise removal directly. */
export function storageRemoveItem(key: string) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    warnStorageUnavailable(error);
  }
}
