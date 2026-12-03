import { z } from 'zod';
import type { Offer, OfferListPage, OfferStatus } from '@/services/types/offer';
import { OFFER_STATUSES } from '@/services/types/offer';

const offerStatusSchema = z.enum(
  OFFER_STATUSES,
) satisfies z.ZodType<OfferStatus>;

const offerSchema = z.object({
  id: z.number(),
  applicationId: z.number(),
  status: offerStatusSchema,
  currency: z.string(),
  salaryMin: z.number().nullable(),
  salaryMax: z.number().nullable(),
  equityNotes: z.string().nullable(),
  benefitsNotes: z.string().nullable(),
  decidedAt: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<Offer>;

export const offerResponseSchema = offerSchema;

export const offersResponseSchema = z.object({
  offers: z.array(offerSchema),
  total: z.number(),
}) satisfies z.ZodType<OfferListPage>;
