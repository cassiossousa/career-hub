import { Stack, TextField } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import type {
  useAttachContact,
  useCreateContact,
} from '../../services/api/contacts';
import type { ContactCreate } from '../../services/types/contact';
import { FieldRow, FormActions } from './HubUi';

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
  'data-agent-id'?: string | undefined;
}

function ContactTextField({
  label,
  value,
  onChange,
  error,
  helperText,
  'data-agent-id': agentId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: boolean;
  helperText?: string;
  'data-agent-id'?: string | undefined;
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
      data-agent-id={agentId ?? 'text-field'}
    />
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
        data-agent-id={`contact-text-field-${draft.name}`}
      />
      <ContactTextField
        label={t.role}
        value={draft.role}
        onChange={(role) => {
          onChange({ role });
        }}
        data-agent-id="contact-text-field-role"
      />
    </FieldRow>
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
        data-agent-id="contact-text-field-email"
      />
      <ContactTextField
        label={t.company}
        value={draft.company}
        onChange={(company) => {
          onChange({ company });
        }}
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
  const [draft, setDraft] = useState<ContactDraft>(EMPTY_CONTACT_DRAFT);
  const [nameError, setNameError] = useState(false);
  const updateDraft = (patch: Partial<ContactDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  return { draft, nameError, setNameError, updateDraft };
}

export function NewContactForm({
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
