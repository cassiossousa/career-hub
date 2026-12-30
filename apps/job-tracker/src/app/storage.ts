let storageWarned = false;

function warnStorageUnavailable(error: unknown): void {
  if (storageWarned) return;
  storageWarned = true;
  console.warn('Web Storage unavailable - values stay in memory.', error);
}

function ignoreStorageError(call: () => void): void {
  try {
    call();
  } catch (error) {
    warnStorageUnavailable(error);
  }
}

export function storageGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageGetJson(key: string): unknown {
  const raw = storageGetItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function storageSetItem(key: string, value: string) {
  ignoreStorageError(() => {
    localStorage.setItem(key, value);
  });
}

export function storageSetJson(key: string, value: unknown) {
  storageSetItem(key, JSON.stringify(value));
}

/** @internal Deletes a storage key; specs exercise removal directly. */
export function storageRemoveItem(key: string) {
  ignoreStorageError(() => {
    localStorage.removeItem(key);
  });
}
