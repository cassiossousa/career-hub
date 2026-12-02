import { renderHook, waitFor } from '@testing-library/react';
import snapshotEn from '../../data/portfolio.snapshot.en.json';
import { jsonResponse } from '../../test/fetchMock';
import {
  projectsFixture,
  siteDocumentFixture,
  sitePayloadFixture,
} from '../../test/portfolioSiteFixture';
import { resetPortfolioSiteDataCache, usePortfolioSiteData } from './siteData';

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
    if (url.includes('/api/portfolio/site')) {
      return Promise.resolve(jsonResponse(true, 200, site));
    }
    if (url.includes('/api/github/projects')) {
      return Promise.resolve(jsonResponse(true, 200, projects));
    }
    return Promise.resolve(jsonResponse(false, 404, {}));
  });
}

function mockFetchRejecting(): void {
  fetchMock.mockRejectedValue(new Error('network down'));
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

beforeEach(() => {
  resetPortfolioSiteDataCache();
  fetchMock.mockReset();
  global.fetch = fetchMock;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('usePortfolioSiteData', () => {
  it('serves API documents and projects when both endpoints succeed', async () => {
    mockFetch();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('api');
    expect(current.document?.basics.fullName).toBe('Fixture Person');
    expect(current.projects).toHaveLength(2);
    expect(current.asOf).toBeNull();
  });

  it('falls back to the snapshot document when the site endpoint fails', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes('/api/portfolio/site')) {
        return Promise.resolve(jsonResponse(false, 500, {}));
      }
      return Promise.resolve(
        jsonResponse(true, 200, { projects: projectsFixture }),
      );
    });
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('mixed');
    expect(current.asOf).toBe(snapshotEn.generatedAt);
    // Snapshot document is the committed real content, not the fixture.
    expect(current.document?.basics.fullName).not.toBe('Fixture Person');
    expect(current.projects).toHaveLength(2);
  });

  it('falls back to snapshot projects when only the projects endpoint fails', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes('/api/github/projects')) {
        return Promise.resolve(jsonResponse(false, 502, {}));
      }
      return Promise.resolve(jsonResponse(true, 200, sitePayloadFixture));
    });
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('mixed');
    expect(current.document?.basics.fullName).toBe('Fixture Person');
    expect(current.projects.length).toBeGreaterThan(0);
  });

  it('serves the snapshot for both sections when the API is unreachable', async () => {
    mockFetchRejecting();
    const { current } = await renderReadySiteData('pt-BR');

    expect(current.source).toBe('snapshot');
    expect(current.document).not.toBeNull();
    expect(current.projects.length).toBeGreaterThan(0);
    expect(current.asOf).toBe(snapshotEn.generatedAt);
  });

  it('resolves the requested locale with en fallback for unknown locales', async () => {
    mockFetch({
      documents: {
        en: siteDocumentFixture,
        'pt-BR': {
          ...siteDocumentFixture,
          basics: { ...siteDocumentFixture.basics, fullName: 'Pessoa Fixture' },
        },
      },
    });
    const { current } = await renderReadySiteData('pt-BR');

    expect(current.document?.basics.fullName).toBe('Pessoa Fixture');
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
        requestUrl(input).includes('/api/portfolio/site'),
      ),
    ).toHaveLength(1);
    expect(second.result.current.document?.basics.fullName).toBe(
      'Pessoa Fixture',
    );
  });

  it('drops malformed entries while normalizing API payloads', async () => {
    mockFetch(
      {
        documents: {
          en: {
            basics: { fullName: 'Fixture Person', links: 'not-an-array' },
            summary: 42,
            summarySkills: 'nope',
            experience: [
              {
                company: 'Good',
                role: 'Dev',
                start: '2020-01',
                bullets: [
                  { text: 'ok', skills: ['React'] },
                  { missingText: true },
                  'junk',
                ],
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
            ],
          },
        },
      },
      {
        projects: [
          { slug: 'ok', title: 'OK', repoUrl: 'https://example.com' },
          { slug: 'bad' },
          'junk',
        ],
      },
    );
    const { current } = await renderReadySiteData('en');

    expect(current.document?.summary).toBe('');
    expect(current.document?.summarySkills).toEqual([]);
    expect(current.document?.experience).toHaveLength(1);
    expect(current.document?.experience[0]?.bullets).toHaveLength(1);
    expect(current.document?.languages).toHaveLength(1);
    expect(current.projects).toHaveLength(1);
    expect(current.projects[0]?.slug).toBe('ok');
  });
});
