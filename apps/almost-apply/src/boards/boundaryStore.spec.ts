import { siteEntryFor } from '../testkit/specHelpers';
import { BOUNDARIES_KEY, type BoundaryOverrides } from './boundaryStore';

const mockStorage = new Map<string, unknown>();

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
jest.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: {
        get: jest.fn((key: string) =>
          Promise.resolve({ [key]: mockStorage.get(key) }),
        ),
        set: jest.fn((items: Record<string, unknown>) => {
          for (const [k, v] of Object.entries(items)) mockStorage.set(k, v);
          return Promise.resolve();
        }),
      },
    },
  },
}));

// jscpd:ignore-end

import {
  clearBoundaryOverride,
  effectiveSpec,
  getBoundaryOverrides,
  saveBoundaryOverride,
} from './boundaryStore';

const SOLIDES = siteEntryFor('solides');
const GREENHOUSE = siteEntryFor('greenhouse');

function storedOverrides(): BoundaryOverrides {
  return (mockStorage.get(BOUNDARIES_KEY) ?? {}) as BoundaryOverrides;
}

beforeEach(() => {
  mockStorage.clear();
});

describe('getBoundaryOverrides', () => {
  it('returns an empty map when nothing is stored', async () => {
    await expect(getBoundaryOverrides()).resolves.toEqual({});
  });

  it('ignores a malformed string stored value', async () => {
    mockStorage.set(BOUNDARIES_KEY, 'garbage');
    await expect(getBoundaryOverrides()).resolves.toEqual({});
  });

  it('ignores malformed stored object values', async () => {
    mockStorage.set(BOUNDARIES_KEY, { solides: 'nope', greenhouse: 42 });
    await expect(getBoundaryOverrides()).resolves.toEqual({});
  });

  it('returns stored spec objects keyed by site', async () => {
    mockStorage.set(BOUNDARIES_KEY, {
      solides: { selector: '#submit-app' },
    });
    await expect(getBoundaryOverrides()).resolves.toEqual({
      solides: { selector: '#submit-app' },
    });
  });
});

describe('effectiveSpec', () => {
  it('falls back to the compiled default when no override exists', () => {
    expect(effectiveSpec(SOLIDES, {})).toEqual(SOLIDES.defaultSpec);
    expect(effectiveSpec(GREENHOUSE, {})).toEqual(GREENHOUSE.defaultSpec);
  });

  it('prefers a stored override over the default', () => {
    const overrides = { solides: { selector: '#custom-submit' } };
    expect(effectiveSpec(SOLIDES, overrides)).toEqual({
      selector: '#custom-submit',
    });
  });

  it('an empty override disables the site (null spec)', () => {
    const overrides = { solides: {}, greenhouse: { selector: ' ' } };
    expect(effectiveSpec(SOLIDES, overrides)).toBeNull();
    expect(effectiveSpec(GREENHOUSE, overrides)).toBeNull();
  });
});

describe('save/clearBoundaryOverride', () => {
  it('saves an override and clearBoundaryOverride restores the default', async () => {
    await saveBoundaryOverride('solides', { labelPattern: 'finalizar' });
    expect(storedOverrides()).toEqual({
      solides: { labelPattern: 'finalizar' },
    });

    await clearBoundaryOverride('solides');
    expect(storedOverrides()).toEqual({});
    const overrides = await getBoundaryOverrides();
    expect(effectiveSpec(SOLIDES, overrides)).toEqual(SOLIDES.defaultSpec);
  });

  it('clearBoundaryOverride is a no-op for unknown sites', async () => {
    await expect(clearBoundaryOverride('lever')).resolves.toBeUndefined();
    expect(storedOverrides()).toEqual({});
  });
});
