import {
  type UseMutationOptions,
  type UseQueryOptions,
  useQuery,
} from '@tanstack/react-query';
import type { Offer, OfferCreate, OfferListPage } from '../types/offer';
import { apiClient } from './client';
import {
  useInvalidatingDelete,
  useInvalidatingMutation,
} from './mutationUtils';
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
  return useQuery({
    queryKey: applicationOffersKey(applicationId),
    queryFn: async () => {
      const response = await apiClient.get(
        `/api/applications/${applicationId}/offers`,
      );
      return offersResponseSchema.parse(response.data);
    },
    ...options,
  });
}

export function useCreateOffer(
  applicationId: number,
  options?: Omit<UseMutationOptions<Offer, Error, OfferCreate>, 'mutationFn'>,
) {
  return useInvalidatingMutation(
    async (data: OfferCreate) => {
      const response = await apiClient.post(
        `/api/applications/${applicationId}/offers`,
        data,
      );
      return offerResponseSchema.parse(response.data);
    },
    () => [applicationOffersKey(applicationId)],
    options,
  );
}

export function useDeleteOffer(
  applicationId: number,
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  return useInvalidatingDelete(
    (id) => apiClient.delete(`/api/offers/${id}`),
    () => [applicationOffersKey(applicationId)],
    options,
  );
}
