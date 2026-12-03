import { HttpResponse, http } from 'msw';
import type {
  ApplicationContact,
  Contact,
  ContactCreate,
} from '../services/types/contact';
import { findApplication } from './mockApplications';
import { conflictJson, notFoundJson, or, pageOf } from './mockShared';
import { mockDb } from './mockState';

function buildContact(body: ContactCreate, now: string): Contact {
  return {
    id: mockDb.nextContactId++,
    name: body.name,
    email: or(body.email, null),
    phone: or(body.phone, null),
    linkedinUrl: or(body.linkedinUrl, null),
    company: or(body.company, null),
    role: or(body.role, null),
    notes: or(body.notes, null),
    createdAt: now,
    updatedAt: now,
  };
}

export const contactHandlers = [
  http.get('/api/contacts', ({ request }) => {
    const { items, total } = pageOf(
      mockDb.contacts.toSorted((a, b) => a.name.localeCompare(b.name)),
      new URL(request.url).searchParams,
    );
    return HttpResponse.json({ contacts: items, total });
  }),

  http.post('/api/contacts', async ({ request }) => {
    const body = (await request.json()) as ContactCreate;
    const contact = buildContact(body, new Date().toISOString());
    mockDb.contacts.push(contact);
    return HttpResponse.json(contact, { status: 201 });
  }),

  http.get('/api/applications/:id/contacts', ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const result: ApplicationContact[] = mockDb.applicationContacts
      .filter((link) => link.applicationId === app.id)
      .flatMap((link) => {
        const contact = mockDb.contacts.find((c) => c.id === link.contactId);
        return contact === undefined
          ? []
          : [
              {
                applicationId: app.id,
                contact,
                isPrimary: link.isPrimary,
              },
            ];
      });
    return HttpResponse.json(result);
  }),

  http.post(
    '/api/applications/:id/contacts/:contactId',
    ({ params, request }) => {
      const app = findApplication(Number(params.id));
      if (app instanceof Response) return app;
      const contactId = Number(params.contactId);
      const contact = mockDb.contacts.find((c) => c.id === contactId);
      if (!contact) {
        return notFoundJson('Contact not found');
      }
      if (
        mockDb.applicationContacts.some(
          (link) =>
            link.applicationId === app.id && link.contactId === contactId,
        )
      ) {
        return conflictJson('conflict', 'Contact already linked');
      }
      const primary =
        new URL(request.url).searchParams.get('primary') === 'true';
      mockDb.applicationContacts.push({
        applicationId: app.id,
        contactId,
        isPrimary: primary,
      });
      return HttpResponse.json(
        { applicationId: app.id, contact, isPrimary: primary },
        { status: 201 },
      );
    },
  ),

  http.delete('/api/applications/:id/contacts/:contactId', ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const contactId = Number(params.contactId);
    const index = mockDb.applicationContacts.findIndex(
      (link) => link.applicationId === app.id && link.contactId === contactId,
    );
    if (index === -1) {
      return notFoundJson('Contact link not found');
    }
    mockDb.applicationContacts.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
