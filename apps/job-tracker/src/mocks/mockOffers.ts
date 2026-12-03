import { HttpResponse, http } from 'msw';
import type { Offer, OfferCreate, OfferUpdate } from '../services/types/offer';
import { findApplication } from './mockApplications';
import { notFoundJson, or, pageOf } from './mockShared';
import { mockDb } from './mockState';

function buildOffer(
  applicationId: number,
  body: OfferCreate,
  now: string,
): Offer {
  return {
    id: mockDb.nextOfferId++,
    applicationId,
    status: or(body.status, 'received'),
    currency: body.currency.toUpperCase(),
    salaryMin: or(body.salaryMin, null),
    salaryMax: or(body.salaryMax, null),
    equityNotes: or(body.equityNotes, null),
    benefitsNotes: or(body.benefitsNotes, null),
    decidedAt: or(body.decidedAt, null),
    notes: or(body.notes, null),
    createdAt: now,
    updatedAt: now,
  };
}

export const offerHandlers = [
  http.get('/api/applications/:id/offers', ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const result = mockDb.offers.filter((o) => o.applicationId === app.id);
    const { items, total } = pageOf(result, new URL(request.url).searchParams);
    return HttpResponse.json({ offers: items, total });
  }),

  http.post('/api/applications/:id/offers', async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const body = (await request.json()) as OfferCreate;
    const offer = buildOffer(app.id, body, new Date().toISOString());
    mockDb.offers.push(offer);
    return HttpResponse.json(offer, { status: 201 });
  }),

  http.patch('/api/offers/:id', async ({ params, request }) => {
    const offer = mockDb.offers.find((o) => o.id === Number(params.id));
    if (!offer) {
      return notFoundJson('Offer not found');
    }
    const body = (await request.json()) as OfferUpdate;
    Object.assign(offer, body, { updatedAt: new Date().toISOString() });
    return HttpResponse.json(offer);
  }),

  http.delete('/api/offers/:id', ({ params }) => {
    const index = mockDb.offers.findIndex((o) => o.id === Number(params.id));
    if (index === -1) {
      return notFoundJson('Offer not found');
    }
    mockDb.offers.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
