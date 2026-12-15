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

export function buildOfferCreate(draft: OfferDraft): OfferCreate {
  const timing: Pick<OfferCreate, 'decidedAt' | 'notes'> = {};
  if (draft.decidedAt !== '') {
    timing.decidedAt = new Date(draft.decidedAt).toISOString();
  }
  const notes = draft.notes.trim();
  if (notes !== '') timing.notes = notes;
  return {
    currency: draft.currency.trim().toUpperCase(),
    status: draft.status,
    ...compensationFields(draft),
    ...timing,
  };
}
