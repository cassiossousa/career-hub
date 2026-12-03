import { HttpResponse, http } from 'msw';
import type {
  CoverLetter,
  CoverLetterUpsert,
} from '../services/types/coverLetter';
import { findApplication } from './mockApplications';
import { notFoundJson, or } from './mockShared';
import { mockDb } from './mockState';

const COVER_LETTER_PATH = '/api/applications/:id/cover-letter';

function letterFields(existing: CoverLetter | undefined, now: string) {
  return {
    id: existing?.id ?? mockDb.nextCoverLetterId++,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}

function upsertCoverLetter(
  applicationId: number,
  body: CoverLetterUpsert,
): CoverLetter {
  const now = new Date().toISOString();
  const existing = mockDb.coverLetters.find(
    (l) => l.applicationId === applicationId,
  );
  const letter: CoverLetter = {
    applicationId,
    locale: body.locale,
    subject: or(body.subject, null),
    bodyText: body.bodyText,
    ...letterFields(existing, now),
  };
  if (existing) {
    mockDb.coverLetters = mockDb.coverLetters.map((l) =>
      l.id === letter.id ? letter : l,
    );
  } else {
    mockDb.coverLetters.push(letter);
  }
  return letter;
}

export const coverLetterHandlers = [
  http.get(COVER_LETTER_PATH, ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const letter = mockDb.coverLetters.find((l) => l.applicationId === app.id);
    if (!letter) {
      return notFoundJson('Cover letter not found');
    }
    return HttpResponse.json(letter);
  }),

  http.put(COVER_LETTER_PATH, async ({ params, request }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const body = (await request.json()) as CoverLetterUpsert;
    const letter = upsertCoverLetter(app.id, body);
    return HttpResponse.json(letter);
  }),

  http.delete(COVER_LETTER_PATH, ({ params }) => {
    const app = findApplication(Number(params.id));
    if (app instanceof Response) return app;
    const index = mockDb.coverLetters.findIndex(
      (l) => l.applicationId === app.id,
    );
    if (index === -1) {
      return notFoundJson('Cover letter not found');
    }
    mockDb.coverLetters.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
