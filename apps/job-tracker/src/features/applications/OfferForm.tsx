import { Stack, TextField } from '@mui/material';
import { useState } from 'react';
import { EnumSelectField } from '../../components/EnumSelectField/EnumSelectField';
import { useTranslation } from '../../i18n/Provider';
import type { useCreateOffer } from '../../services/api/offers';
import { OFFER_STATUSES } from '../../services/types/offer';
import { FieldRow, MutationFormActions } from './HubUi';
import { NotesTextField } from './NotesTextField';
import {
  buildOfferCreate,
  EMPTY_OFFER_DRAFT,
  type OfferDraft,
} from './offerDraft';

interface OfferFormProps {
  createMutation: ReturnType<typeof useCreateOffer>;
  onDone: () => void;
}

interface OfferDraftFieldsProps {
  draft: OfferDraft;
  update: (patch: Partial<OfferDraft>) => void;
}

function useOfferLabels() {
  const { messages } = useTranslation();
  return messages.applicationHub.offers;
}

function SalaryRangeFields({ draft, update }: OfferDraftFieldsProps) {
  const t = useOfferLabels();
  return (
    <>
      <TextField
        size="small"
        type="number"
        label={t.salaryMin}
        value={draft.salaryMin}
        onChange={(e) => {
          update({ salaryMin: e.target.value });
        }}
        sx={{ flex: 1 }}
        data-agent-id="text-field-salary-min"
      />
      <TextField
        size="small"
        type="number"
        label={t.salaryMax}
        value={draft.salaryMax}
        onChange={(e) => {
          update({ salaryMax: e.target.value });
        }}
        sx={{ flex: 1 }}
        data-agent-id="text-field-salary-max"
      />
    </>
  );
}

function CompensationFields({
  draft,
  update,
  currencyError,
}: OfferDraftFieldsProps & { currencyError: boolean }) {
  const t = useOfferLabels();
  return (
    <FieldRow>
      <TextField
        size="small"
        label={t.currency}
        value={draft.currency}
        onChange={(e) => {
          update({ currency: e.target.value });
        }}
        error={currencyError}
        helperText={currencyError ? t.currencyRequired : ''}
        sx={{ width: 120 }}
        data-agent-id="text-field-currency"
      />
      <SalaryRangeFields draft={draft} update={update} />
    </FieldRow>
  );
}

function StatusDateFields({ draft, update }: OfferDraftFieldsProps) {
  const t = useOfferLabels();
  return (
    <FieldRow>
      <EnumSelectField
        label={t.status}
        value={draft.status}
        options={OFFER_STATUSES}
        optionLabel={(option) => t.statuses[option]}
        onChange={(status) => {
          update({ status });
        }}
        data-agent-id="enum-select-field-status"
      />
      <TextField
        size="small"
        type="date"
        label={t.decidedAt}
        value={draft.decidedAt}
        onChange={(e) => {
          update({ decidedAt: e.target.value });
        }}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ flex: 1 }}
        data-agent-id="text-field-decided-at"
      />
    </FieldRow>
  );
}

function OfferNotesFields({ draft, update }: OfferDraftFieldsProps) {
  const t = useOfferLabels();
  return (
    <>
      <TextField
        size="small"
        label={t.equity}
        value={draft.equity}
        onChange={(e) => {
          update({ equity: e.target.value });
        }}
        data-agent-id="text-field-equity"
      />
      <TextField
        size="small"
        label={t.benefits}
        value={draft.benefits}
        onChange={(e) => {
          update({ benefits: e.target.value });
        }}
        data-agent-id="text-field-benefits"
      />
      <NotesTextField
        label={t.notes}
        value={draft.notes}
        onChange={(notes) => {
          update({ notes });
        }}
        data-agent-id="notes-text-field-notes"
      />
    </>
  );
}

export function OfferForm({ createMutation, onDone }: OfferFormProps) {
  const t = useOfferLabels();
  const [draft, setDraft] = useState<OfferDraft>(EMPTY_OFFER_DRAFT);
  const [currencyError, setCurrencyError] = useState(false);

  const update = (patch: Partial<OfferDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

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
        update={update}
        currencyError={currencyError}
      />
      <StatusDateFields draft={draft} update={update} />
      <OfferNotesFields draft={draft} update={update} />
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
