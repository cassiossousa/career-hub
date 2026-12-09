/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { BOUNDARIES_KEY } from '../../boards/boundaryStore';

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
  draftFromSpec,
  listBoundaryStates,
  resetBoundaryDraft,
  saveBoundaryDraft,
  specFromDraft,
  validateBoundaryDraft,
} from './boundaryOptions';

beforeEach(() => {
  mockStorage.clear();
  document.body.innerHTML = '';
});

describe('draft/spec conversion', () => {
  it('draftFromSpec maps null to empty fields and specs to their values', () => {
    expect(draftFromSpec(null)).toEqual({ selector: '', labelPattern: '' });
    expect(
      draftFromSpec({ selector: 'button', labelPattern: 'submit' }),
    ).toEqual({ selector: 'button', labelPattern: 'submit' });
  });

  it('specFromDraft trims and drops empty matchers', () => {
    expect(specFromDraft({ selector: ' button ', labelPattern: ' ' })).toEqual({
      selector: 'button',
    });
    expect(specFromDraft({ selector: '', labelPattern: '' })).toEqual({});
  });
});

describe('validateBoundaryDraft', () => {
  it('accepts an empty draft (site disable) and valid matchers', () => {
    expect(
      validateBoundaryDraft({ selector: '', labelPattern: '' }),
    ).toBeNull();
    expect(
      validateBoundaryDraft({
        selector: 'button[type="submit"]',
        labelPattern: 'submit|enviar',
      }),
    ).toBeNull();
  });

  it('rejects an invalid CSS selector', () => {
    expect(
      validateBoundaryDraft({ selector: '>>>', labelPattern: '' }),
    ).toContain('Invalid CSS selector');
  });

  it('rejects an invalid regex', () => {
    expect(
      validateBoundaryDraft({ selector: '', labelPattern: '([' }),
    ).toContain('Invalid label pattern');
  });
});

describe('listBoundaryStates', () => {
  it('reports compiled defaults when nothing is overridden', async () => {
    const states = await listBoundaryStates();
    expect(states.map((s) => s.entry.siteId)).toEqual([
      'solides',
      'greenhouse',
      'lever',
      'workable',
    ]);
    for (const state of states) {
      expect(state.source).toBe('default');
      expect(state.spec).not.toBeNull();
    }
  });

  it('reflects overrides, including the disabled (empty) state', async () => {
    mockStorage.set(BOUNDARIES_KEY, {
      solides: { selector: '#custom' },
      greenhouse: {},
    });
    const states = await listBoundaryStates();
    const solides = states.find((s) => s.entry.siteId === 'solides');
    const greenhouse = states.find((s) => s.entry.siteId === 'greenhouse');
    expect(solides?.source).toBe('override');
    expect(solides?.draft).toEqual({
      selector: '#custom',
      labelPattern: '',
    });
    expect(greenhouse?.spec).toBeNull();
    expect(greenhouse?.source).toBe('none');
  });
});

describe('saveBoundaryDraft / resetBoundaryDraft', () => {
  it('rejects invalid drafts without touching storage', async () => {
    const result = await saveBoundaryDraft('solides', {
      selector: '',
      labelPattern: '([',
    });
    expect(result.kind).toBe('invalid');
    expect(mockStorage.get(BOUNDARIES_KEY)).toBeUndefined();
  });

  it('saves a valid draft and reset restores the default', async () => {
    await expect(
      saveBoundaryDraft('solides', {
        selector: '',
        labelPattern: 'enviar candidatura',
      }),
    ).resolves.toEqual({ kind: 'saved' });
    expect(mockStorage.get(BOUNDARIES_KEY)).toEqual({
      solides: { labelPattern: 'enviar candidatura' },
    });

    await resetBoundaryDraft('solides');
    expect(mockStorage.get(BOUNDARIES_KEY)).toEqual({});
  });
});
