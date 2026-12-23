import { HttpResponse, http } from 'msw/http';
import type { ProfileFact, ProfileFactUpsert } from '../services/types/facts';
import { notFoundJson, pageOf } from './mockShared';
import { mockDb } from './mockState';

const FACT_PATH = '/api/facts/:key';

export const factHandlers = [
  http.get('/api/facts', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const category = params.get('category');
    const result =
      category === null
        ? [...mockDb.profileFacts]
        : mockDb.profileFacts.filter((f) => f.category === category);
    const { items, total } = pageOf(result, params);
    return HttpResponse.json({ facts: items, total });
  }),

  http.get(FACT_PATH, ({ params }) => {
    const fact = mockDb.profileFacts.find((f) => f.key === params.key);
    if (!fact) {
      return notFoundJson('Profile fact not found');
    }
    return HttpResponse.json(fact);
  }),

  http.put(FACT_PATH, async ({ params, request }) => {
    const body = (await request.json()) as ProfileFactUpsert;
    const key = String(params.key).toLowerCase();
    const now = new Date().toISOString();
    const existing = mockDb.profileFacts.find((f) => f.key === key);
    const fact: ProfileFact = {
      key,
      category: body.category,
      value: body.value,
      sensitivity: body.sensitivity ?? 'normal',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    mockDb.profileFacts = [
      ...mockDb.profileFacts.filter((f) => f.key !== key),
      fact,
    ].toSorted((a, b) => a.key.localeCompare(b.key));
    return HttpResponse.json(fact);
  }),

  http.delete(FACT_PATH, ({ params }) => {
    const index = mockDb.profileFacts.findIndex((f) => f.key === params.key);
    if (index === -1) {
      return notFoundJson('Profile fact not found');
    }
    mockDb.profileFacts.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
