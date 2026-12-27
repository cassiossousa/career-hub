import { Stack } from '@mui/material';
import { useState } from 'react';
import { EnumSelectField } from '../../components/EnumSelectField/EnumSelectField';
import { useTranslation } from '../../i18n/Provider';
import type { useCreateOffer } from '../../services/api/offers';
import type { OfferCreate, OfferStatus } from '../../services/types/offer';
import { OFFER_STATUSES } from '../../services/types/offer';
import {
  FieldRow,
  HubTextField,
  MutationFormActions,
  useDraftFields,
} from './HubUi';

interface OfferFormProps {
  createMutation: ReturnType<typeof useCreateOffer>;
  onDone: () => void;
}

type OfferField = ReturnType<typeof useDraftFields<OfferDraft>>['field'];

interface OfferDraftFieldsProps {
  draft: OfferDraft;
  field: OfferField;
}

function useOfferLabels() {
  const { messages } = useTranslation();
  return messages.applicationHub.offers;
}

function SalaryRangeFields({ draft, field }: OfferDraftFieldsProps) {
  const t = useOfferLabels();
  return (
    <>
      <HubTextField
        type="number"
        label={t.salaryMin}
        value={draft.salaryMin}
        onChange={field('salaryMin')}
        sx={{ flex: 1 }}
        data-agent-id="text-field-salary-min"
      />
      <HubTextField
        type="number"
        label={t.salaryMax}
        value={draft.salaryMax}
        onChange={field('salaryMax')}
        sx={{ flex: 1 }}
        data-agent-id="text-field-salary-max"
      />
    </>
  );
}

function CompensationFields({
  draft,
  field,
  currencyError,
}: OfferDraftFieldsProps & { currencyError: boolean }) {
  const t = useOfferLabels();
  return (
    <FieldRow>
      <HubTextField
        label={t.currency}
        value={draft.currency}
        onChange={field('currency')}
        error={currencyError}
        helperText={currencyError ? t.currencyRequired : ''}
        sx={{ width: { xs: '100%', sm: 120 } }}
        data-agent-id="text-field-currency"
      />
      <SalaryRangeFields draft={draft} field={field} />
    </FieldRow>
  );
}

function StatusDateFields({ draft, field }: OfferDraftFieldsProps) {
  const t = useOfferLabels();
  return (
    <FieldRow>
      <EnumSelectField
        label={t.status}
        value={draft.status}
        options={OFFER_STATUSES}
        optionLabel={(option) => t.statuses[option]}
        onChange={field('status')}
        data-agent-id="enum-select-field-status"
      />
      <HubTextField
        type="date"
        label={t.decidedAt}
        value={draft.decidedAt}
        onChange={field('decidedAt')}
        sx={{ flex: 1 }}
        slotProps={{ inputLabel: { shrink: true } }}
        data-agent-id="text-field-decided-at"
      />
    </FieldRow>
  );
}

function OfferNotesFields({ draft, field }: OfferDraftFieldsProps) {
  const t = useOfferLabels();
  return (
    <>
      <HubTextField
        label={t.equity}
        value={draft.equity}
        onChange={field('equity')}
        data-agent-id="text-field-equity"
      />
      <HubTextField
        label={t.benefits}
        value={draft.benefits}
        onChange={field('benefits')}
        data-agent-id="text-field-benefits"
      />
      <HubTextField
        label={t.notes}
        value={draft.notes}
        onChange={field('notes')}
        multiline
        minRows={2}
        maxLength={2000}
        data-agent-id="notes-text-field-notes"
      />
    </>
  );
}

export function OfferForm({ createMutation, onDone }: OfferFormProps) {
  const t = useOfferLabels();
  const { draft, field } = useDraftFields<OfferDraft>(EMPTY_OFFER_DRAFT);
  const [currencyError, setCurrencyError] = useState(false);

  const submit = () => {
    if (!/^[a-z]{3}$/i.test(draft.currency.trim())) {
      setCurrencyError(true);
      return;
    }
    setCurrencyError(false);
    createMutation.mutate(buildOfferCreate(draft), { onSuccess: onDone });
  };

  return (
    <Stack spacing={1.5} sx={{ maxWidth: 720 }}>
      <CompensationFields
        draft={draft}
        field={field}
        currencyError={currencyError}
      />
      <StatusDateFields draft={draft} field={field} />
      <OfferNotesFields draft={draft} field={field} />
      <MutationFormActions
        mutation={createMutation}
        submitLabel={t.add}
        onSubmit={submit}
        onCancel={onDone}
        data-agent-id="mutation-form-actions"
      />
    </Stack>
  );
}

type OfferDraft = {
  currency: string;
  salaryMin: string;
  salaryMax: string;
  equity: string;
  benefits: string;
  status: OfferStatus;
  decidedAt: string;
  notes: string;
};

const EMPTY_OFFER_DRAFT: OfferDraft = {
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

function buildOfferCreate(draft: OfferDraft): OfferCreate {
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
