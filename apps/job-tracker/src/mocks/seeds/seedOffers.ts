import type { Offer } from '../../services/types/offer';
import { daysAgo } from './seedShared';

export const seedOffers: Offer[] = [
  {
    id: 1,
    applicationId: 9,
    status: 'negotiating',
    currency: 'BRL',
    salaryMin: 22000,
    salaryMax: 26000,
    equityNotes: 'RSUs vesting over 4 years.',
    benefitsNotes: 'Health plan + 25 PTO days.',
    decidedAt: null,
    notes: 'Asked for remote days clarification.',
    createdAt: daysAgo(1),
    updatedAt: daysAgo(0),
  },
];
