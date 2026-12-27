import { StatusChip } from '@career-hub/ui/components';
import {
  Button,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import type { useAttachContact } from '../../services/api/contacts';
import type { ApplicationContact, Contact } from '../../services/types/contact';
import { ItemCard, ItemDeleteButton, joinedMeta, MetaText } from './HubItemUi';

function ContactRow({
  entry,
  onDetach,
  detachPending,
}: {
  entry: ApplicationContact;
  onDetach: (contactId: number) => void;
  detachPending: boolean;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  const contact = entry.contact;

  return (
    <ItemCard>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
      >
        <Typography variant="subtitle2">{contact.name}</Typography>
        {entry.isPrimary && <StatusChip color="primary" label={t.primary} />}
        <ItemDeleteButton
          label={t.detach}
          pending={detachPending}
          onClick={() => {
            onDetach(contact.id);
          }}
          data-agent-id="item-delete-button-detach"
        />
      </Stack>
      <MetaText text={joinedMeta([contact.role, contact.company])} />
      <ContactLinks contact={contact} />
    </ItemCard>
  );
}

function ContactLinks({ contact }: { contact: Contact }) {
  return (
    <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
      {contact.email !== null && (
        <Typography variant="body2">
          <Link href={`mailto:${contact.email}`}>{contact.email}</Link>
        </Typography>
      )}
      {contact.phone !== null && (
        <Typography variant="body2">{contact.phone}</Typography>
      )}
      {contact.linkedinUrl !== null && (
        <Link href={contact.linkedinUrl} target="_blank" rel="noreferrer">
          LinkedIn
        </Link>
      )}
    </Stack>
  );
}

interface LinkExistingFormProps {
  contacts: Pick<Contact, 'id' | 'name' | 'role'>[];
  attachMutation: ReturnType<typeof useAttachContact>;
  onDone: () => void;
}

function LinkContactSelect({
  contacts,
  selectedId,
  onSelect,
}: {
  contacts: LinkExistingFormProps['contacts'];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  return (
    <FormControl size="small" sx={{ minWidth: 220 }}>
      <InputLabel>{t.name}</InputLabel>
      <Select
        label={t.name}
        value={selectedId === null ? '' : String(selectedId)}
        onChange={(e) => {
          const value = e.target.value;
          onSelect(value === '' ? null : Number(value));
        }}
        data-agent-id="select"
      >
        {contacts.map((contact) => (
          <MenuItem key={contact.id} value={String(contact.id)}>
            {contact.name}
            {contact.role !== null ? ` - ${contact.role}` : ''}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

export function LinkExistingForm({
  contacts,
  attachMutation,
  onDone,
}: LinkExistingFormProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  const [selectedId, setSelectedId] = useState<number | null>(null);

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      sx={{ gap: 1, alignItems: { xs: 'stretch', sm: 'center' } }}
    >
      <LinkContactSelect
        contacts={contacts}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      <Button
        variant="contained"
        size="small"
        disabled={selectedId === null || attachMutation.isPending}
        onClick={() => {
          if (selectedId !== null) {
            attachMutation.mutate(
              { contactId: selectedId },
              { onSuccess: onDone },
            );
          }
        }}
        data-agent-id="button-attach"
      >
        {t.attach}
      </Button>
      <Button size="small" onClick={onDone} data-agent-id="button-cancel">
        {messages.common.cancel}
      </Button>
      {attachMutation.isError && (
        <Typography variant="body2" color="error">
          {messages.common.error}
        </Typography>
      )}
    </Stack>
  );
}

export function LinkedContactRows({
  linked,
  detachPending,
  onDetach,
}: {
  linked: ApplicationContact[];
  detachPending: boolean;
  onDetach: (contactId: number) => void;
}) {
  return (
    <>
      {linked.map((entry) => (
        <ContactRow
          key={entry.contact.id}
          entry={entry}
          onDetach={onDetach}
          detachPending={detachPending}
        />
      ))}
    </>
  );
}

export function ContactsMutationError({
  attachError,
  detachError,
  createError,
}: {
  attachError: boolean;
  detachError: boolean;
  createError: boolean;
}) {
  const { messages } = useTranslation();
  if (!(attachError || detachError || createError)) return null;
  return (
    <Typography variant="body2" color="error">
      {messages.common.error}
    </Typography>
  );
}
