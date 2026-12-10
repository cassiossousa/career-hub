import { StatusChip } from '@career-hub/ui/components';
import { Typography } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplicationOffers,
  useCreateOffer,
  useDeleteOffer,
} from '../../services/api/offers';
import type { Application } from '../../services/types/application';
import type { Offer } from '../../services/types/offer';
import {
  HubItemSection,
  ItemCard,
  ItemDeleteButton,
  ItemHeader,
  joinedMeta,
  MetaText,
} from './HubItemUi';
import { PanelGate } from './HubUi';
import { OfferForm } from './OfferForm';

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
        <HubItemSection
          isEmpty={page.offers.length === 0}
          emptyText={messages.applicationHub.offers.empty}
          addLabel={messages.applicationHub.offers.add}
          showForm={showForm}
          onShowForm={() => {
            setShowForm(true);
          }}
          form={
            <OfferForm
              createMutation={createMutation}
              onDone={() => {
                setShowForm(false);
              }}
            />
          }
        >
          {page.offers.map((offer) => (
            <OfferRow
              key={offer.id}
              offer={offer}
              applicationId={application.id}
            />
          ))}
        </HubItemSection>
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
        <StatusChip
          color={offer.status === 'accepted' ? 'success' : 'default'}
          label={t.statuses[offer.status]}
        />
        <ItemDeleteButton
          label={t.delete}
          pending={deleteMutation.isPending}
          onClick={() => {
            deleteMutation.mutate(offer.id);
          }}
          data-agent-id="item-delete-button-delete"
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
