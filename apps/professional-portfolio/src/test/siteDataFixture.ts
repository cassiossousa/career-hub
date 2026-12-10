import { renderHook, waitFor } from '@testing-library/react';
import type { PortfolioSiteDataState } from '../services/portfolio/siteData';
import {
  resetPortfolioSiteDataCache,
  usePortfolioSiteData,
} from '../services/portfolio/siteData';
import type { SiteDocument } from '../types/portfolioSite';
import { jsonResponse } from './fetchMock';
import { projectsFixture, sitePayloadFixture } from './portfolioSiteFixture';

export const FIXTURE_FULL_NAME = 'Fixture Person';
export const SITE_ROUTE = '/api/portfolio/site';
const PROJECTS_ROUTE = '/api/github/projects';
export const PORTUGUESE_FIXTURE_NAME = 'Pessoa Fixture';
export const MINIMAL_FULL_NAME = 'Minimal Person';

export const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL]>();

export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

export function mockFetch(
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

export function mockFetchRejecting(): void {
  fetchMock.mockRejectedValue(new Error('network down'));
}

export function mockSiteEndpointFailing(): void {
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

export function mockProjectsEndpointFailing(): void {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = requestUrl(input);
    if (url.includes(PROJECTS_ROUTE)) {
      return Promise.resolve(jsonResponse(false, 502, {}));
    }
    return Promise.resolve(jsonResponse(true, 200, sitePayloadFixture));
  });
}

export async function renderReadySiteData(
  locale: Parameters<typeof usePortfolioSiteData>[0],
) {
  const rendered = renderHook(() => usePortfolioSiteData(locale));
  await waitFor(() => {
    expect(rendered.result.current.status).toBe('ready');
  });
  return rendered.result;
}

export const malformedSitePayload = {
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
        { role: 'Dev', start: '2020-01' },
        { company: 'NoStart', role: 'Dev' },
        {
          company: 'Present Co',
          role: 'Dev',
          start: '2020-01',
          end: '2021-06',
          present: true,
          bullets: [],
        },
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
        { language: 'german', proficiency: 'Native', name: 'German' },
        {
          language: 'french',
          proficiency: 'Fluent',
          proficiencyLabel: 'Native',
        },
      ],
    },
  },
};

export const malformedProjectsPayload = {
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
    { title: 'NoSlug', repoUrl: 'https://example.com/noslug' },
    { slug: 'no-title', repoUrl: 'https://example.com/notitle' },
    { slug: 'no-repo', title: 'No Repo' },
    'junk',
  ],
};

function expectNormalizedExperience(
  experience: SiteDocument['experience'],
): void {
  expect(experience).toEqual([
    expect.objectContaining({
      end: undefined,
      present: undefined,
      bullets: [{ text: 'ok', skills: ['React'] }],
    }),
    expect.objectContaining({ bullets: [] }),
    expect.objectContaining({ present: true, end: '2021-06' }),
  ]);
}

export function expectNormalizedDocument(document: SiteDocument): void {
  expect(document.summary).toBe('');
  expect(document.summarySkills).toEqual([]);
  expect(document.basics.headline).toBeUndefined();
  expect(document.basics.links).toEqual([
    { kind: 'other', url: 'https://a.example', label: undefined },
    { kind: 'other', url: 'https://b.example', label: undefined },
  ]);
  expectNormalizedExperience(document.experience);
  expect(document.skillGroups).toEqual([]);
  expect(document.languages).toHaveLength(2);
  expect(document.languages[1]).toEqual({
    language: '',
    proficiency: '',
    name: 'French',
    proficiencyLabel: 'Native',
  });
}

export function expectNormalizedProjects(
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

// Shared spec lifecycle: fresh fetch mock + cache reset per test.
export function installSiteDataSpecLifecycle(): void {
  beforeEach(() => {
    resetPortfolioSiteDataCache();
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
}
