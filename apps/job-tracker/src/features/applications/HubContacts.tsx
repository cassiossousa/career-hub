import { EmptyState } from '@career-hub/ui/components';
import { Button, Stack } from '@mui/material';
import { useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import {
  useApplicationContacts,
  useAttachContact,
  useContacts,
  useCreateContact,
  useDetachContact,
} from '../../services/api/contacts';
import type { Application } from '../../services/types/application';
import type { ApplicationContact, Contact } from '../../services/types/contact';
import { NewContactForm } from './ContactCreateForm';
import {
  ContactsMutationError,
  LinkExistingForm,
  LinkedContactRows,
} from './ContactRow';
import { PanelGate } from './HubUi';

type ContactsMode = 'idle' | 'link' | 'create';

export function HubContacts({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const linkedQuery = useApplicationContacts(application.id);
  const directoryQuery = useContacts();
  const attachMutation = useAttachContact(application.id);
  const createMutation = useCreateContact();
  const [mode, setMode] = useState<ContactsMode>('idle');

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
  mode: ContactsMode;
  onModeChange: (mode: ContactsMode) => void;
  attachMutation: ReturnType<typeof useAttachContact>;
  createMutation: ReturnType<typeof useCreateContact>;
  applicationId: number;
}

interface ContactsModeFormsProps {
  mode: ContactsMode;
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

interface ContactsIdleButtonsProps {
  canLink: boolean;
  directoryLoading: boolean;
  onModeChange: ContactsBodyProps['onModeChange'];
}

function ContactsIdleButtons({
  canLink,
  directoryLoading,
  onModeChange,
}: ContactsIdleButtonsProps) {
  const { messages } = useTranslation();
  const t = messages.applicationHub.contacts;
  const actions = [
    {
      label: t.linkExisting,
      agentId: 'button-link-existing',
      disabled: directoryLoading || !canLink,
      onClick: () => {
        onModeChange('link');
      },
    },
    {
      label: t.createNew,
      agentId: 'button-create-new',
      disabled: false,
      onClick: () => {
        onModeChange('create');
      },
    },
  ];
  return (
    <Stack direction="row" sx={{ gap: 1 }}>
      {actions.map((action) => (
        <Button
          key={action.agentId}
          variant="outlined"
          size="small"
          sx={{ alignSelf: 'flex-start' }}
          disabled={action.disabled}
          onClick={action.onClick}
          data-agent-id={action.agentId}
        >
          {action.label}
        </Button>
      ))}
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
