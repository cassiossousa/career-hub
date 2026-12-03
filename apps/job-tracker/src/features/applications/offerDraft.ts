import type { OfferCreate, OfferStatus } from '../../services/types/offer';

export type OfferDraft = {
  currency: string;
  salaryMin: string;
  salaryMax: string;
  equity: string;
  benefits: string;
  status: OfferStatus;
  decidedAt: string;
  notes: string;
};

export const EMPTY_OFFER_DRAFT: OfferDraft = {
  currency: '',
  salaryMin: '',
  salaryMax: '',
  equity: '',
  benefits: '',
  status: 'received',
  decidedAt: '',
  notes: '',
};

function optionalNumber(raw: string): number | null {
  if (raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function compensationFields(
  draft: OfferDraft,
): Pick<
  OfferCreate,
  'salaryMin' | 'salaryMax' | 'equityNotes' | 'benefitsNotes'
> {
  const data: Pick<
    OfferCreate,
    'salaryMin' | 'salaryMax' | 'equityNotes' | 'benefitsNotes'
  > = {};
  const min = optionalNumber(draft.salaryMin);
  const max = optionalNumber(draft.salaryMax);
  if (min !== null) data.salaryMin = min;
  if (max !== null) data.salaryMax = max;
  const equity = draft.equity.trim();
  if (equity !== '') data.equityNotes = equity;
  const benefits = draft.benefits.trim();
  if (benefits !== '') data.benefitsNotes = benefits;
  return data;
}

function timingFields(
  draft: OfferDraft,
): Pick<OfferCreate, 'decidedAt' | 'notes'> {
  const data: Pick<OfferCreate, 'decidedAt' | 'notes'> = {};
  if (draft.decidedAt !== '') {
    data.decidedAt = new Date(draft.decidedAt).toISOString();
  }
  const notes = draft.notes.trim();
  if (notes !== '') data.notes = notes;
  return data;
}

export function buildOfferCreate(draft: OfferDraft): OfferCreate {
  return {
    currency: draft.currency.trim().toUpperCase(),
    status: draft.status,
    ...compensationFields(draft),
    ...timingFields(draft),
  };
}
