import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { Offer, OfferCreate, OfferListPage } from '../types/offer';
import {
  deleteJson,
  getJson,
  postJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import {
  offerResponseSchema,
  offersResponseSchema,
} from './schemas/offerSchemas';

const OFFERS_QUERY_KEY = ['offers'];

function applicationOffersKey(applicationId: number) {
  return [...OFFERS_QUERY_KEY, 'application', applicationId] as const;
}

export function useApplicationOffers(
  applicationId: number,
  options?: Omit<UseQueryOptions<OfferListPage>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    applicationOffersKey(applicationId),
    () =>
      getJson(
        `/api/applications/${applicationId}/offers`,
        offersResponseSchema,
      ),
    options,
  );
}

export function useCreateOffer(
  applicationId: number,
  options?: Omit<UseMutationOptions<Offer, Error, OfferCreate>, 'mutationFn'>,
) {
  return useApiMutation(
    (data: OfferCreate) =>
      postJson(
        `/api/applications/${applicationId}/offers`,
        offerResponseSchema,
        data,
      ),
    [applicationOffersKey(applicationId)],
    options,
  );
}

export function useDeleteOffer(
  applicationId: number,
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (id: number) => deleteJson(`/api/offers/${id}`),
    [applicationOffersKey(applicationId)],
    options,
  );
}
