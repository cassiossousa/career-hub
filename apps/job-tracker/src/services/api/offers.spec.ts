// @regression-guard: offer hooks list seeded offers per application, create with defaults/uppercased currency, delete by id, and surface 404s.
import { renderHook } from '@testing-library/react';
import { mockDb, resetMockData } from '../../mocks/mockState';
import {
  ApiTestWrapper,
  expectQueryError,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import type { OfferCreate } from '../types/offer';
import { useApplicationOffers, useCreateOffer, useDeleteOffer } from './offers';

const APP_WITH_OFFER = 9;
const APP_WITHOUT_OFFER = 1;

const CREATE_BODY: OfferCreate = {
  currency: 'usd',
  salaryMin: 100000,
  salaryMax: 140000,
  notes: 'Sign-on bonus requested.',
};

describe('useApplicationOffers', () => {
  beforeEach(() => {
    resetMockData();
  });

  it('returns the seeded offers for the application', async () => {
    const { result } = renderHook(() => useApplicationOffers(APP_WITH_OFFER), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.offers).toHaveLength(1);
    expect(result.current.data?.offers[0]?.status).toBe('negotiating');
    expect(result.current.data?.total).toBe(1);
  });

  it('returns an empty page for an application without offers', async () => {
    const { result } = renderHook(
      () => useApplicationOffers(APP_WITHOUT_OFFER),
      {
        wrapper: ApiTestWrapper,
      },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.offers).toHaveLength(0);
    expect(result.current.data?.total).toBe(0);
  });

  it('errors when the application does not exist', async () => {
    const { result } = renderHook(() => useApplicationOffers(999999), {
      wrapper: ApiTestWrapper,
    });
    await expectQueryError(result);
  });
});

describe('useCreateOffer', () => {
  beforeEach(() => {
    resetMockData();
  });

  it('creates an offer with defaults and uppercases the currency', async () => {
    const { result } = renderHook(
      () => ({
        offers: useApplicationOffers(APP_WITHOUT_OFFER),
        create: useCreateOffer(APP_WITHOUT_OFFER),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.offers.isSuccess);

    result.current.create.mutate(CREATE_BODY);
    await waitForQuerySuccess(() => result.current.create.isSuccess);

    const created = result.current.create.data;
    if (created === undefined) {
      throw new Error('expected the create mutation to return an offer');
    }
    expect(created.status).toBe('received');
    expect(created.currency).toBe('USD');
    expect(created.salaryMin).toBe(100000);
    expect(created.salaryMax).toBe(140000);
    expect(created.equityNotes).toBeNull();
    expect(created.benefitsNotes).toBeNull();
    expect(created.decidedAt).toBeNull();
    expect(created.applicationId).toBe(APP_WITHOUT_OFFER);
    expect(mockDb.offers.some((o) => o.id === created.id)).toBe(true);
  }, 20000);
});

describe('useDeleteOffer', () => {
  beforeEach(() => {
    resetMockData();
  });

  it('deletes the offer and refreshes the list', async () => {
    const { result } = renderHook(
      () => ({
        offers: useApplicationOffers(APP_WITH_OFFER),
        remove: useDeleteOffer(APP_WITH_OFFER),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.offers.isSuccess);
    expect(result.current.offers.data?.offers).toHaveLength(1);

    result.current.remove.mutate(1);
    await waitForQuerySuccess(() => result.current.remove.isSuccess);

    await waitForQuerySuccess(
      () => result.current.offers.data?.offers.length === 0,
    );
    expect(mockDb.offers.find((o) => o.id === 1)).toBeUndefined();
  }, 20000);

  it('surfaces a 404 when deleting a missing offer', async () => {
    const { result } = renderHook(() => useDeleteOffer(APP_WITH_OFFER), {
      wrapper: ApiTestWrapper,
    });
    result.current.mutate(999999);
    await waitForQuerySuccess(() => result.current.isError);
    expect(result.current.isError).toBe(true);
  }, 20000);
});
