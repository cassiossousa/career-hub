import { HttpResponse, http } from 'msw';
import type {
  Portfolio,
  PortfolioContent,
  PortfolioDocumentWrite,
} from '../services/types/portfolio';
import { notFoundJson, orEmpty } from './mockShared';
import { mockDb } from './mockState';

function portfolioContentFromBody(
  body: PortfolioDocumentWrite,
): PortfolioContent {
  return {
    basics: body.basics,
    summary: body.summary,
    summarySkills: body.summarySkills,
    experience: orEmpty(body.experience),
    skillGroups: orEmpty(body.skillGroups),
    projects: orEmpty(body.projects),
    languages: orEmpty(body.languages),
  };
}

const emptyPortfolioFilters = (): Portfolio['filters'] => ({
  levels: [],
  areas: [],
  locations: [],
  remoteOnly: false,
});

function portfolioFiltersFor(
  body: PortfolioDocumentWrite,
): Portfolio['filters'] {
  return body.filters ?? mockDb.portfolio?.filters ?? emptyPortfolioFilters();
}

function upsertPortfolioDocument(body: PortfolioDocumentWrite): Portfolio {
  const now = new Date().toISOString();
  const current = mockDb.portfolio;
  mockDb.portfolio = {
    id: current === null ? 1 : current.id,
    filters: portfolioFiltersFor(body),
    documents: {
      ...(current === null ? {} : current.documents),
      [body.locale]: portfolioContentFromBody(body),
    },
    createdAt: current === null ? now : current.createdAt,
    updatedAt: now,
  };
  return mockDb.portfolio;
}

export const portfolioHandlers = [
  http.get('/api/portfolio', () => {
    if (mockDb.portfolio === null) {
      return notFoundJson('Portfolio not found');
    }
    return HttpResponse.json(mockDb.portfolio);
  }),

  http.put('/api/portfolio', async ({ request }) => {
    const body = (await request.json()) as PortfolioDocumentWrite;
    const portfolioDoc = upsertPortfolioDocument(body);
    return HttpResponse.json(portfolioDoc);
  }),
];
