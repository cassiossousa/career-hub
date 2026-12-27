import { Stack } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import type {
  useAttachContact,
  useCreateContact,
} from '../../services/api/contacts';
import type { ContactCreate } from '../../services/types/contact';
import { FieldRow, FormActions, HubTextField, useDraftFields } from './HubUi';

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

type ContactField = ReturnType<typeof useDraftFields<ContactDraft>>['field'];

interface NewContactFieldsProps {
  draft: ContactDraft;
  nameError: boolean;
  field: ContactField;
  'data-agent-id'?: string | undefined;
}

function NameRoleFields({ draft, nameError, field }: NewContactFieldsProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  return (
    <FieldRow>
      <HubTextField
        label={t.name}
        value={draft.name}
        onChange={field('name')}
        error={nameError}
        helperText={nameError ? t.nameRequired : ''}
        sx={{ flex: 1 }}
        data-agent-id={`contact-text-field-${draft.name}`}
      />
      <HubTextField
        label={t.role}
        value={draft.role}
        onChange={field('role')}
        sx={{ flex: 1 }}
        data-agent-id="contact-text-field-role"
      />
    </FieldRow>
  );
}

function ContactDetailFields({
  draft,
  field,
}: Pick<NewContactFieldsProps, 'draft' | 'field'>) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  return (
    <FieldRow>
      <HubTextField
        label={t.email}
        value={draft.email}
        onChange={field('email')}
        sx={{ flex: 1 }}
        data-agent-id="contact-text-field-email"
      />
      <HubTextField
        label={t.company}
        value={draft.company}
        onChange={field('company')}
        sx={{ flex: 1 }}
        data-agent-id="contact-text-field-company"
      />
    </FieldRow>
  );
}

function NewContactFields({
  'data-agent-id': agentId,
  ...props
}: NewContactFieldsProps) {
  return (
    <div data-agent-id={agentId}>
      <NameRoleFields {...props} />
      <ContactDetailFields {...props} />
    </div>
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
  const { draft, field } = useDraftFields<ContactDraft>(EMPTY_CONTACT_DRAFT);
  const [nameError, setNameError] = useState(false);
  return { draft, nameError, setNameError, field };
}

export function NewContactForm({
  createMutation,
  attachMutation,
  onDone,
}: NewContactFormProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  const { draft, nameError, setNameError, field } = useContactDraft();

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
        field={field}
        data-agent-id="new-contact-fields"
      />
      <FormActions
        submitLabel={t.save}
        pending={createMutation.isPending || attachMutation.isPending}
        onSubmit={submit}
        onCancel={onDone}
        error={createMutation.isError || attachMutation.isError}
        data-agent-id="form-actions"
      />
    </Stack>
  );
}
