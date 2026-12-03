import { Chip, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { EmptyState } from '../../components/AsyncStatus/AsyncStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplicationOffers,
  useCreateOffer,
  useDeleteOffer,
} from '../../services/api/offers';
import type { Application } from '../../services/types/application';
import {
  OFFER_STATUSES,
  type Offer,
  type OfferCreate,
  type OfferStatus,
} from '../../services/types/offer';
import {
  AddItemButton,
  EnumSelectField,
  FieldRow,
  ItemCard,
  ItemDeleteButton,
  ItemHeader,
  joinedMeta,
  MetaText,
  MutationFormActions,
  PanelGate,
} from './HubUi';
import { NotesTextField } from './NotesTextField';

export function HubOffers({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const offersQuery = useApplicationOffers(application.id);
  const createMutation = useCreateOffer(application.id);
  const [showForm, setShowForm] = useState(false);

  return (
    <PanelGate
      query={offersQuery}
      subject={messages.applicationHub.tabs.offers}
    >
      {(page) => (
        <Stack spacing={2} sx={{ maxWidth: 720 }}>
          {page.offers.length === 0 && !showForm && (
            <EmptyState title={messages.applicationHub.offers.empty} />
          )}
          {page.offers.map((offer) => (
            <OfferRow
              key={offer.id}
              offer={offer}
              applicationId={application.id}
            />
          ))}
          {showForm ? (
            <OfferForm
              createMutation={createMutation}
              onDone={() => {
                setShowForm(false);
              }}
            />
          ) : (
            <AddItemButton
              label={messages.applicationHub.offers.add}
              onClick={() => {
                setShowForm(true);
              }}
            />
          )}
        </Stack>
      )}
    </PanelGate>
  );
}

function formatSalary(offer: Offer, locale: string): string | null {
  if (offer.salaryMin === null && offer.salaryMax === null) return null;
  return [offer.salaryMin, offer.salaryMax]
    .filter((v): v is number => v !== null)
    .map((v) => `${offer.currency} ${v.toLocaleString(locale)}`)
    .join(' - ');
}

function OfferRow({
  offer,
  applicationId,
}: {
  offer: Offer;
  applicationId: number;
}) {
  const { locale, messages } = useTranslation();
  const t = messages.applicationHub.offers;
  const deleteMutation = useDeleteOffer(applicationId);
  const salary = formatSalary(offer, locale);

  return (
    <ItemCard>
      <ItemHeader title={offer.currency}>
        <Chip
          size="small"
          color={offer.status === 'accepted' ? 'success' : 'default'}
          label={t.statuses[offer.status]}
        />
        <ItemDeleteButton
          label={t.delete}
          pending={deleteMutation.isPending}
          onClick={() => {
            deleteMutation.mutate(offer.id);
          }}
        />
      </ItemHeader>
      {salary !== null && <Typography variant="body2">{salary}</Typography>}
      <MetaText
        text={joinedMeta([
          offer.equityNotes,
          offer.benefitsNotes,
          offer.decidedAt === null
            ? null
            : `${t.decidedAt}: ${new Date(offer.decidedAt).toLocaleDateString(locale)}`,
        ])}
      />
      {offer.notes !== null && offer.notes !== '' && (
        <Typography variant="body2">{offer.notes}</Typography>
      )}
    </ItemCard>
  );
}

interface OfferFormProps {
  createMutation: ReturnType<typeof useCreateOffer>;
  onDone: () => void;
}

function optionalNumber(raw: string): number | null {
  if (raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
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

function buildOfferCreate(draft: OfferDraft): OfferCreate {
  return {
    currency: draft.currency.trim().toUpperCase(),
    status: draft.status,
    ...compensationFields(draft),
    ...timingFields(draft),
  };
}

interface OfferDraftFieldsProps {
  draft: OfferDraft;
  update: (patch: Partial<OfferDraft>) => void;
}

function SalaryRangeFields({ draft, update }: OfferDraftFieldsProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.offers;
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
      />
    </>
  );
}

function CompensationFields({
  draft,
  update,
  currencyError,
}: OfferDraftFieldsProps & { currencyError: boolean }) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.offers;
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
      />
      <SalaryRangeFields draft={draft} update={update} />
    </FieldRow>
  );
}

function StatusDateFields({
  draft,
  update,
}: {
  draft: OfferDraft;
  update: (patch: Partial<OfferDraft>) => void;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.offers;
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
      />
    </FieldRow>
  );
}

function OfferNotesFields({
  draft,
  update,
}: {
  draft: OfferDraft;
  update: (patch: Partial<OfferDraft>) => void;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.offers;
  return (
    <>
      <TextField
        size="small"
        label={t.equity}
        value={draft.equity}
        onChange={(e) => {
          update({ equity: e.target.value });
        }}
      />
      <TextField
        size="small"
        label={t.benefits}
        value={draft.benefits}
        onChange={(e) => {
          update({ benefits: e.target.value });
        }}
      />
      <NotesTextField
        label={t.notes}
        value={draft.notes}
        onChange={(notes) => {
          update({ notes });
        }}
      />
    </>
  );
}

function OfferForm({ createMutation, onDone }: OfferFormProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.offers;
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
      />
    </Stack>
  );
}
