import type {
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';
import type {
  ApplicationContact,
  Contact,
  ContactCreate,
  ContactListPage,
} from '../types/contact';
import {
  deleteJson,
  getJson,
  postJson,
  useApiMutation,
  useApiQuery,
} from './apiFetch';
import {
  applicationContactsResponseSchema,
  contactResponseSchema,
  contactsResponseSchema,
} from './schemas/contactSchemas';

const CONTACTS_QUERY_KEY = ['contacts'];
const APPLICATION_CONTACTS_QUERY_KEY = 'applicationContacts';

function applicationContactsKey(applicationId: number) {
  return [
    ...CONTACTS_QUERY_KEY,
    APPLICATION_CONTACTS_QUERY_KEY,
    applicationId,
  ] as const;
}

/** Full contact directory (not scoped to an application). */
export function useContacts(
  options?: Omit<UseQueryOptions<ContactListPage>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    CONTACTS_QUERY_KEY,
    () => getJson('/api/contacts', contactsResponseSchema),
    options,
  );
}

/** Contacts linked to one application, with primary flag. */
export function useApplicationContacts(
  applicationId: number,
  options?: Omit<UseQueryOptions<ApplicationContact[]>, 'queryKey' | 'queryFn'>,
) {
  return useApiQuery(
    applicationContactsKey(applicationId),
    () =>
      getJson(
        `/api/applications/${applicationId}/contacts`,
        applicationContactsResponseSchema,
      ),
    options,
  );
}

export function useCreateContact(
  options?: Omit<
    UseMutationOptions<Contact, Error, ContactCreate>,
    'mutationFn'
  >,
) {
  return useApiMutation(
    (data: ContactCreate) =>
      postJson('/api/contacts', contactResponseSchema, data),
    [CONTACTS_QUERY_KEY],
    options,
  );
}

export function useAttachContact(
  applicationId: number,
  options?: Omit<
    UseMutationOptions<
      ApplicationContact,
      Error,
      { contactId: number; primary?: boolean }
    >,
    'mutationFn'
  >,
) {
  return useApiMutation(
    ({ contactId, primary }) => {
      const params = new URLSearchParams();
      if (primary === true) params.set('primary', 'true');
      const query = params.size > 0 ? `?${params.toString()}` : '';
      return postJson(
        `/api/applications/${applicationId}/contacts/${contactId}${query}`,
        applicationContactsResponseSchema.element,
        {},
      );
    },
    [applicationContactsKey(applicationId)],
    options,
  );
}

export function useDetachContact(
  applicationId: number,
  options?: Omit<UseMutationOptions<void, Error, number>, 'mutationFn'>,
) {
  return useApiMutation(
    (contactId: number) =>
      deleteJson(`/api/applications/${applicationId}/contacts/${contactId}`),
    [applicationContactsKey(applicationId)],
    options,
  );
}
