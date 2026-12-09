import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type { Portfolio, PortfolioDocumentWrite } from '../types/portfolio';
import { getJson, putJson, useApiMutation, useApiQuery } from './apiFetch';
import { portfolioResponseSchema } from './schemas/portfolioSchemas';

const PORTFOLIO_QUERY_KEY = ['portfolio'];

export function usePortfolio(
  options?: Omit<UseQueryOptions<Portfolio>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    PORTFOLIO_QUERY_KEY,
    () => getJson('/api/portfolio', portfolioResponseSchema),
    options,
  );
}

export function useUpsertPortfolio(
  options?: Omit<
    UseMutationOptions<Portfolio, Error, PortfolioDocumentWrite>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (data: PortfolioDocumentWrite) =>
      putJson('/api/portfolio', portfolioResponseSchema, data),
    [PORTFOLIO_QUERY_KEY],
    options,
  );
}
