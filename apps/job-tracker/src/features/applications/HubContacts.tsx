import {
  Button,
  Chip,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { EmptyState } from '../../components/AsyncStatus/AsyncStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplicationContacts,
  useAttachContact,
  useContacts,
  useCreateContact,
  useDetachContact,
} from '../../services/api/contacts';
import type { Application } from '../../services/types/application';
import type {
  ApplicationContact,
  Contact,
  ContactCreate,
} from '../../services/types/contact';
import {
  FieldRow,
  FormActions,
  ItemCard,
  ItemDeleteButton,
  joinedMeta,
  MetaText,
  PanelGate,
} from './HubUi';

export function HubContacts({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const linkedQuery = useApplicationContacts(application.id);
  const directoryQuery = useContacts();
  const attachMutation = useAttachContact(application.id);
  const createMutation = useCreateContact();
  const [mode, setMode] = useState<'idle' | 'link' | 'create'>('idle');

  return (
    <PanelGate
      query={linkedQuery}
      subject={messages.applicationHub.tabs.contacts}
    >
      {(linked) => {
        const linkedIds = new Set(linked.map((entry) => entry.contact.id));
        const linkable = (directoryQuery.data?.contacts ?? []).filter(
          (contact) => !linkedIds.has(contact.id),
        );
        return (
          <ContactsBody
            linked={linked}
            linkable={linkable}
            directoryLoading={directoryQuery.isLoading}
            mode={mode}
            onModeChange={setMode}
            attachMutation={attachMutation}
            createMutation={createMutation}
            applicationId={application.id}
          />
        );
      }}
    </PanelGate>
  );
}

interface ContactsBodyProps {
  linked: ApplicationContact[];
  linkable: Pick<Contact, 'id' | 'name' | 'role'>[];
  directoryLoading: boolean;
  mode: 'idle' | 'link' | 'create';
  onModeChange: (mode: 'idle' | 'link' | 'create') => void;
  attachMutation: ReturnType<typeof useAttachContact>;
  createMutation: ReturnType<typeof useCreateContact>;
  applicationId: number;
}

interface ContactsModeFormsProps {
  mode: 'idle' | 'link' | 'create';
  linkable: ContactsBodyProps['linkable'];
  directoryLoading: boolean;
  attachMutation: ContactsBodyProps['attachMutation'];
  createMutation: ContactsBodyProps['createMutation'];
  onModeChange: ContactsBodyProps['onModeChange'];
}

function ContactsModeForms({
  mode,
  linkable,
  directoryLoading,
  attachMutation,
  createMutation,
  onModeChange,
}: ContactsModeFormsProps) {
  const done = () => {
    onModeChange('idle');
  };
  if (mode === 'link' && !directoryLoading && linkable.length > 0) {
    return (
      <LinkExistingForm
        contacts={linkable}
        attachMutation={attachMutation}
        onDone={done}
      />
    );
  }
  if (mode === 'create') {
    return (
      <NewContactForm
        createMutation={createMutation}
        attachMutation={attachMutation}
        onDone={done}
      />
    );
  }
  return null;
}

function ContactsIdleButtons({
  canLink,
  directoryLoading,
  onModeChange,
}: {
  canLink: boolean;
  directoryLoading: boolean;
  onModeChange: ContactsBodyProps['onModeChange'];
}) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  return (
    <Stack direction="row" sx={{ gap: 1 }}>
      <Button
        variant="outlined"
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        disabled={directoryLoading || !canLink}
        onClick={() => {
          onModeChange('link');
        }}
      >
        {t.linkExisting}
      </Button>
      <Button
        variant="outlined"
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        onClick={() => {
          onModeChange('create');
        }}
      >
        {t.createNew}
      </Button>
    </Stack>
  );
}

function ContactsActions(props: ContactsModeFormsProps) {
  return (
    <>
      <ContactsModeForms {...props} />
      {props.mode === 'idle' && (
        <ContactsIdleButtons
          canLink={props.linkable.length > 0}
          directoryLoading={props.directoryLoading}
          onModeChange={props.onModeChange}
        />
      )}
    </>
  );
}

function ContactsMutationError({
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

interface LinkedContactRowsProps {
  linked: ContactsBodyProps['linked'];
  detachPending: boolean;
  onDetach: (contactId: number) => void;
}

function LinkedContactRows({
  linked,
  detachPending,
  onDetach,
}: LinkedContactRowsProps) {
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

function ContactsBody({
  linked,
  linkable,
  directoryLoading,
  mode,
  onModeChange,
  attachMutation,
  createMutation,
  applicationId,
}: ContactsBodyProps) {
  const { messages } = useTranslation();
  const detachMutation = useDetachContact(applicationId);

  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      {linked.length === 0 && mode === 'idle' && (
        <EmptyState title={messages.applicationHub.contacts.empty} />
      )}
      <LinkedContactRows
        linked={linked}
        detachPending={detachMutation.isPending}
        onDetach={(contactId) => {
          detachMutation.mutate(contactId);
        }}
      />
      <ContactsActions
        mode={mode}
        linkable={linkable}
        directoryLoading={directoryLoading}
        attachMutation={attachMutation}
        createMutation={createMutation}
        onModeChange={onModeChange}
      />
      <ContactsMutationError
        attachError={attachMutation.isError}
        detachError={detachMutation.isError}
        createError={createMutation.isError}
      />
    </Stack>
  );
}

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
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <Typography variant="subtitle2">{contact.name}</Typography>
        {entry.isPrimary && (
          <Chip size="small" color="primary" label={t.primary} />
        )}
        <ItemDeleteButton
          label={t.detach}
          pending={detachPending}
          onClick={() => {
            onDetach(contact.id);
          }}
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

function LinkExistingForm({
  contacts,
  attachMutation,
  onDone,
}: LinkExistingFormProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  const [selectedId, setSelectedId] = useState<number | null>(null);

  return (
    <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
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
      >
        {t.attach}
      </Button>
      <Button size="small" onClick={onDone}>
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

interface NewContactFormProps {
  createMutation: ReturnType<typeof useCreateContact>;
  attachMutation: ReturnType<typeof useAttachContact>;
  onDone: () => void;
}

interface ContactDraft {
  name: string;
  role: string;
  email: string;
  company: string;
}

function optionalTrimmed(raw: string): string | undefined {
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

function buildContactCreate(draft: ContactDraft): ContactCreate | null {
  const name = draft.name.trim();
  if (name === '') return null;
  const data: ContactCreate = { name };
  const role = optionalTrimmed(draft.role);
  const email = optionalTrimmed(draft.email);
  const company = optionalTrimmed(draft.company);
  if (role !== undefined) data.role = role;
  if (email !== undefined) data.email = email;
  if (company !== undefined) data.company = company;
  return data;
}

interface NewContactFieldsProps {
  draft: ContactDraft;
  nameError: boolean;
  onChange: (patch: Partial<ContactDraft>) => void;
}

function ContactTextField({
  label,
  value,
  onChange,
  error,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
  helperText?: string;
}) {
  return (
    <TextField
      size="small"
      label={label}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      error={error}
      helperText={helperText}
      sx={{ flex: 1 }}
    />
  );
}

function ContactDetailFields({
  draft,
  onChange,
}: Pick<NewContactFieldsProps, 'draft' | 'onChange'>) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  return (
    <FieldRow>
      <ContactTextField
        label={t.email}
        value={draft.email}
        onChange={(email) => {
          onChange({ email });
        }}
      />
      <ContactTextField
        label={t.company}
        value={draft.company}
        onChange={(company) => {
          onChange({ company });
        }}
      />
    </FieldRow>
  );
}

function NewContactFields(props: NewContactFieldsProps) {
  return (
    <>
      <NameRoleFields {...props} />
      <ContactDetailFields {...props} />
    </>
  );
}

function NameRoleFields({ draft, nameError, onChange }: NewContactFieldsProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  return (
    <FieldRow>
      <ContactTextField
        label={t.name}
        value={draft.name}
        onChange={(name) => {
          onChange({ name });
        }}
        error={nameError}
        helperText={nameError ? t.nameRequired : ''}
      />
      <ContactTextField
        label={t.role}
        value={draft.role}
        onChange={(role) => {
          onChange({ role });
        }}
      />
    </FieldRow>
  );
}

interface CreateAndAttachArgs {
  data: ContactCreate;
  createMutation: ReturnType<typeof useCreateContact>;
  attachMutation: ReturnType<typeof useAttachContact>;
  onDone: () => void;
}

function createAndAttachContact({
  data,
  createMutation,
  attachMutation,
  onDone,
}: CreateAndAttachArgs) {
  createMutation.mutate(data, {
    onSuccess: (contact) => {
      attachMutation.mutate(
        { contactId: contact.id, primary: true },
        { onSuccess: onDone },
      );
    },
  });
}

const EMPTY_CONTACT_DRAFT: ContactDraft = {
  name: '',
  role: '',
  email: '',
  company: '',
};

function useContactDraft() {
  const [draft, setDraft] = useState<ContactDraft>(EMPTY_CONTACT_DRAFT);
  const [nameError, setNameError] = useState(false);
  const updateDraft = (patch: Partial<ContactDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  return { draft, nameError, setNameError, updateDraft };
}

function NewContactForm({
  createMutation,
  attachMutation,
  onDone,
}: NewContactFormProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  const { draft, nameError, setNameError, updateDraft } = useContactDraft();

  const submit = () => {
    const data = buildContactCreate(draft);
    if (data === null) {
      setNameError(true);
      return;
    }
    setNameError(false);
    createAndAttachContact({
      data,
      createMutation,
      attachMutation,
      onDone,
    });
  };

  return (
    <Stack spacing={1.5} sx={{ maxWidth: 720 }}>
      <NewContactFields
        draft={draft}
        nameError={nameError}
        onChange={updateDraft}
      />
      <FormActions
        submitLabel={t.save}
        pending={createMutation.isPending || attachMutation.isPending}
        onSubmit={submit}
        onCancel={onDone}
        error={createMutation.isError || attachMutation.isError}
      />
    </Stack>
  );
}
