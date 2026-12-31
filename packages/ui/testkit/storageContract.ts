/**
 * Shared contract for the per-app `app/storage.ts` Web Storage wrappers.
 * Each app keeps its own module (it is the storage boundary), but the
 * failure-mode behavior - never throw, degrade gracefully - is identical,
 * so the spec body lives here once.
 */
export interface StorageFns {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function describeRoundTripSpecs(
  storage: StorageFns,
  key: string,
  rawStorage: Storage,
): void {
  describe('round-trip', () => {
    beforeEach(() => {
      rawStorage.clear();
      jest.restoreAllMocks();
    });

    it('reads and writes values through localStorage', () => {
      storage.setItem(key, 'pt-BR');

      expect(storage.getItem(key)).toBe('pt-BR');
      expect(rawStorage.getItem(key)).toBe('pt-BR');
    });

    it('returns null for missing keys', () => {
      expect(storage.getItem('missing')).toBeNull();
    });

    it('removes stored values', () => {
      storage.setItem(key, 'pt-BR');
      storage.removeItem(key);

      expect(storage.getItem(key)).toBeNull();
    });
  });
}

const STORAGE_DISABLED = 'Storage disabled';

// Warn-once assertions need a fresh module instance per test: the
// warned flag is module state and survives restoreAllMocks.
function describeWarnSpecs(
  key: string,
  reload: () => Promise<StorageFns>,
): void {
  describe('unavailable-storage warning', () => {
    beforeEach(() => {
      jest.restoreAllMocks();
    });

    it('warns once across repeated storage write failures', async () => {
      const fresh = await reload();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Quota exceeded');
      });

      fresh.setItem(key, 'en');
      fresh.setItem(key, 'en');

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('Web Storage unavailable'),
        expect.any(Error),
      );
      warn.mockRestore();
    });

    it('warns when storage removal fails', async () => {
      const fresh = await reload();
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error(STORAGE_DISABLED);
      });

      fresh.removeItem(key);

      expect(warn).toHaveBeenCalledTimes(1);
      warn.mockRestore();
    });
  });
}

function describeFailureSpecs(storage: StorageFns, key: string): void {
  describe('failure modes', () => {
    beforeEach(() => {
      jest.restoreAllMocks();
    });

    it('does not throw when storage removal fails', () => {
      jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new Error(STORAGE_DISABLED);
      });

      expect(() => {
        storage.removeItem(key);
      }).not.toThrow();
    });

    it('returns null instead of throwing when storage reads fail', () => {
      jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error(STORAGE_DISABLED);
      });

      expect(storage.getItem(key)).toBeNull();
    });

    it('does not throw when storage writes fail', () => {
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Quota exceeded');
      });

      expect(() => {
        storage.setItem(key, 'en');
      }).not.toThrow();
    });
  });
}

export function describeStorageContract(
  storage: StorageFns,
  key: string,
  rawStorage: Storage,
  reload?: () => Promise<StorageFns>,
): void {
  describeRoundTripSpecs(storage, key, rawStorage);
  describeFailureSpecs(storage, key);
  if (reload) {
    describeWarnSpecs(key, reload);
  }
}
