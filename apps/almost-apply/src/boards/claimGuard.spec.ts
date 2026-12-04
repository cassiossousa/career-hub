import type { ApplyFillPlan } from '../api/types';
import { makeApplyRun } from '../testkit/specHelpers';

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

import { BOUNDARIES_KEY } from './boundaryStore';
import { assertFillAllowed } from './claimGuard';

function planFor(applyUrl: string): ApplyFillPlan {
  return {
    run: makeApplyRun({ provider: 'x' }),
    applyUrl,
    slots: {},
  };
}

beforeEach(() => {
  mockStorage.clear();
});

describe('assertFillAllowed', () => {
  it('passes for a supported site with a defined boundary', async () => {
    await expect(
      assertFillAllowed(
        planFor('https://perfil.vagas.solides.com.br/curriculo?vacancyId=1'),
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertFillAllowed(
        planFor('https://job-boards.greenhouse.io/figma/jobs/1'),
      ),
    ).resolves.toBeUndefined();
  });

  it('throws for sites with no registry entry', async () => {
    await expect(
      assertFillAllowed(planFor('https://boards.lever.co/acme/jobs/1')),
    ).rejects.toThrow('no submit boundary defined for boards.lever.co');
  });

  it('throws when the site boundary is disabled via an empty override', async () => {
    mockStorage.set(BOUNDARIES_KEY, { solides: {} });
    await expect(
      assertFillAllowed(
        planFor('https://perfil.vagas.solides.com.br/curriculo?vacancyId=1'),
      ),
    ).rejects.toThrow('no submit boundary defined');
  });

  it('passes again once a valid override is stored', async () => {
    mockStorage.set(BOUNDARIES_KEY, {
      solides: { labelPattern: 'enviar candidatura' },
    });
    await expect(
      assertFillAllowed(
        planFor('https://perfil.vagas.solides.com.br/curriculo?vacancyId=1'),
      ),
    ).resolves.toBeUndefined();
  });

  it('throws with the raw applyUrl when it is not parseable', async () => {
    await expect(assertFillAllowed(planFor('not a url'))).rejects.toThrow(
      'no submit boundary defined for not a url',
    );
  });
});
