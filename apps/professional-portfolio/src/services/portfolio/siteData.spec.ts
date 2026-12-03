import { renderHook, waitFor } from '@testing-library/react';
import snapshotEn from '../../data/portfolio.snapshot.en.json';
import { jsonResponse } from '../../test/fetchMock';
import {
  projectsFixture,
  siteDocumentFixture,
  sitePayloadFixture,
} from '../../test/portfolioSiteFixture';
import type { SiteDocument } from '../../types/portfolioSite';
import type { PortfolioSiteDataState } from './siteData';
import { resetPortfolioSiteDataCache, usePortfolioSiteData } from './siteData';

const SITE_ROUTE = '/api/portfolio/site';
const PROJECTS_ROUTE = '/api/github/projects';
const FIXTURE_FULL_NAME = 'Fixture Person';
const PORTUGUESE_FIXTURE_NAME = 'Pessoa Fixture';
const MINIMAL_FULL_NAME = 'Minimal Person';

const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL]>();

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function mockFetch(
  site: unknown = sitePayloadFixture,
  projects: unknown = { projects: projectsFixture },
): void {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes(SITE_ROUTE)) {
      return Promise.resolve(jsonResponse(true, 200, site));
    }
    if (url.includes(PROJECTS_ROUTE)) {
      return Promise.resolve(jsonResponse(true, 200, projects));
    }
    return Promise.resolve(jsonResponse(false, 404, {}));
  });
}

function mockFetchRejecting(): void {
  fetchMock.mockRejectedValue(new Error('network down'));
}

function mockSiteEndpointFailing(): void {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes(SITE_ROUTE)) {
      return Promise.resolve(jsonResponse(false, 500, {}));
    }
    return Promise.resolve(
      jsonResponse(true, 200, { projects: projectsFixture }),
    );
  });
}

function mockProjectsEndpointFailing(): void {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes(PROJECTS_ROUTE)) {
      return Promise.resolve(jsonResponse(false, 502, {}));
    }
    return Promise.resolve(jsonResponse(true, 200, sitePayloadFixture));
  });
}

async function renderReadySiteData(
  locale: Parameters<typeof usePortfolioSiteData>[0],
) {
  const rendered = renderHook(() => usePortfolioSiteData(locale));
  await waitFor(() => {
    expect(rendered.result.current.status).toBe('ready');
  });
  return rendered.result;
}

const malformedSitePayload = {
  documents: {
    en: {
      basics: {
        fullName: FIXTURE_FULL_NAME,
        headline: 5,
        links: [
          'junk',
          { url: 5 },
          { kind: 1, url: 'https://a.example', label: 2 },
          { url: 'https://b.example' },
        ],
      },
      summary: 42,
      summarySkills: 'nope',
      experience: [
        {
          company: 'Good',
          role: 'Dev',
          start: '2020-01',
          end: 5,
          present: 'yes',
          bullets: [
            { text: 'ok', skills: ['React'] },
            { missingText: true },
            'junk',
          ],
        },
        {
          company: 'NoBullets',
          role: 'Dev',
          start: '2021-01',
          bullets: 'nope',
        },
        { company: 'Missing role', start: '2020-01' },
        'junk-entry',
      ],
      languages: [
        {
          language: 'english',
          proficiency: 'Fluent',
          name: 'English',
          proficiencyLabel: 'Fluent',
        },
        { language: 'spanish' },
        { name: 'French', proficiencyLabel: 'Native' },
      ],
    },
  },
};

const malformedProjectsPayload = {
  projects: [
    { slug: 'ok', title: 'OK', repoUrl: 'https://example.com' },
    {
      slug: 'types',
      title: 'Types',
      repoUrl: 'https://example.com/types',
      description: 5,
      demoUrl: 6,
      stars: 'x',
      technologies: 'no',
      summary: {},
      highlights: null,
      topics: [1, 'ok'],
      category: 7,
      featured: 'yes',
    },
    { slug: 'bad' },
    'junk',
  ],
};

function expectNormalizedDocument(document: SiteDocument): void {
  expect(document.summary).toBe('');
  expect(document.summarySkills).toEqual([]);
  expect(document.basics.headline).toBeUndefined();
  expect(document.basics.links).toEqual([
    { kind: 'other', url: 'https://a.example', label: undefined },
    { kind: 'other', url: 'https://b.example', label: undefined },
  ]);
  expect(document.experience).toHaveLength(2);
  expect(document.experience[0]?.end).toBeUndefined();
  expect(document.experience[0]?.present).toBeUndefined();
  expect(document.experience[0]?.bullets).toHaveLength(1);
  expect(document.experience[1]?.bullets).toEqual([]);
  expect(document.languages).toHaveLength(2);
  expect(document.languages[1]).toEqual({
    language: '',
    proficiency: '',
    name: 'French',
    proficiencyLabel: 'Native',
  });
}

function expectNormalizedProjects(
  projects: PortfolioSiteDataState['projects'],
): void {
  expect(projects).toHaveLength(2);
  expect(projects[0]?.slug).toBe('ok');
  expect(projects[1]).toMatchObject({
    slug: 'types',
    description: '',
    demoUrl: undefined,
    stars: undefined,
    technologies: [],
    summary: [],
    highlights: [],
    topics: ['ok'],
    category: undefined,
    featured: false,
  });
}

beforeEach(() => {
  resetPortfolioSiteDataCache();
  fetchMock.mockReset();
  global.fetch = fetchMock;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('usePortfolioSiteData API content', () => {
  it('serves API documents and projects when both endpoints succeed', async () => {
    mockFetch();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('api');
    expect(current.document.basics.fullName).toBe(FIXTURE_FULL_NAME);
    expect(current.projects).toHaveLength(2);
    expect(current.asOf).toBeNull();
  });

  it('dedupes concurrent loads into a single fetch pair', async () => {
    mockFetch();
    const first = renderHook(() => usePortfolioSiteData('en'));
    const second = renderHook(() => usePortfolioSiteData('pt-BR'));

    await waitFor(() => {
      expect(first.result.current.status).toBe('ready');
      expect(second.result.current.status).toBe('ready');
    });

    expect(
      fetchMock.mock.calls.filter(([input]: [RequestInfo | URL]) =>
        requestUrl(input).includes(SITE_ROUTE),
      ),
    ).toHaveLength(1);
    expect(second.result.current.document.basics.fullName).toBe(
      PORTUGUESE_FIXTURE_NAME,
    );
  });
});

describe('usePortfolioSiteData snapshot fallbacks', () => {
  it('falls back to the snapshot document when the site endpoint fails', async () => {
    mockSiteEndpointFailing();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('mixed');
    expect(current.asOf).toBe(snapshotEn.generatedAt);
    // Snapshot document is the committed real content, not the fixture.
    expect(current.document.basics.fullName).not.toBe(FIXTURE_FULL_NAME);
    expect(current.projects).toHaveLength(2);
  });

  it('falls back to snapshot projects when only the projects endpoint fails', async () => {
    mockProjectsEndpointFailing();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('mixed');
    expect(current.document.basics.fullName).toBe(FIXTURE_FULL_NAME);
    expect(current.projects.length).toBeGreaterThan(0);
  });

  it('serves the snapshot for both sections when the API is unreachable', async () => {
    mockFetchRejecting();
    const { current } = await renderReadySiteData('pt-BR');

    expect(current.source).toBe('snapshot');
    expect(current.document.basics.fullName).toBeTruthy();
    expect(current.projects.length).toBeGreaterThan(0);
    expect(current.asOf).toBe(snapshotEn.generatedAt);
  });
});

describe('usePortfolioSiteData locale resolution', () => {
  it('resolves the requested locale with en fallback for unknown locales', async () => {
    mockFetch({
      documents: {
        en: siteDocumentFixture,
        'pt-BR': {
          ...siteDocumentFixture,
          basics: {
            ...siteDocumentFixture.basics,
            fullName: PORTUGUESE_FIXTURE_NAME,
          },
        },
      },
    });
    const { current } = await renderReadySiteData('pt-BR');

    expect(current.document.basics.fullName).toBe(PORTUGUESE_FIXTURE_NAME);
  });

  it('resolves a locale missing from the payload via the first document', async () => {
    mockFetch({ documents: { fr: siteDocumentFixture } });
    const { current } = await renderReadySiteData('en');

    expect(current.document.basics.fullName).toBe(FIXTURE_FULL_NAME);
  });
});

describe('usePortfolioSiteData payload normalization', () => {
  it('drops malformed entries while normalizing API payloads', async () => {
    mockFetch(malformedSitePayload, malformedProjectsPayload);
    const { current } = await renderReadySiteData('en');

    expect(current.document.basics.fullName).toBe(FIXTURE_FULL_NAME);
    expectNormalizedDocument(current.document);
    expectNormalizedProjects(current.projects);
  });

  it('serves the snapshot when the site payload has no valid documents', async () => {
    mockFetch({ documents: { en: { basics: {} } } }, { projects: 'nope' });
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('snapshot');
    expect(current.document.basics.fullName).not.toBe(FIXTURE_FULL_NAME);
    expect(current.projects.length).toBeGreaterThan(0);
  });
});

describe('usePortfolioSiteData minimal payloads', () => {
  it('normalizes a minimal document with absent optional sections', async () => {
    mockFetch(
      {
        documents: {
          en: {
            basics: { fullName: MINIMAL_FULL_NAME, headline: 'Dev' },
          },
          bad: 'not-a-record',
          alsoBad: { basics: 'nope' },
        },
      },
      { projects: [] },
    );
    const { current } = await renderReadySiteData('en');

    expect(current.document.basics.fullName).toBe(MINIMAL_FULL_NAME);
    expect(current.document.basics.headline).toBe('Dev');
    expect(current.document.basics.links).toEqual([]);
    expect(current.document.basics.subtitle).toBeUndefined();
    expect(current.document.basics.location).toBeUndefined();
    expect(current.document.experience).toEqual([]);
    expect(current.document.languages).toEqual([]);
    expect(current.document.summary).toBe('');
    expect(current.document.summarySkills).toEqual([]);
    expect(current.projects).toEqual([]);
  });

  it('serves the snapshot when documents is not a record', async () => {
    mockFetch({ documents: 'nope' }, { projects: 'nope' });
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('snapshot');
    expect(current.document.basics.fullName).not.toBe(MINIMAL_FULL_NAME);
  });
});
