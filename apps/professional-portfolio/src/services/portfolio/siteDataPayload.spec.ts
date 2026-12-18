import { DEV_YEARS_TOKEN, yearsOfExperience } from '@career-hub/ui/pdf';
import { siteDocumentFixture } from '../../test/portfolioSiteFixture';
import {
  expectNormalizedDocument,
  expectNormalizedProjects,
  FIXTURE_FULL_NAME,
  installSiteDataSpecLifecycle,
  MINIMAL_FULL_NAME,
  malformedProjectsPayload,
  malformedSitePayload,
  mockFetch,
  PORTUGUESE_FIXTURE_NAME,
  renderReadySiteData,
} from '../../test/siteDataFixture';

installSiteDataSpecLifecycle();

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

  it('resolves the dev-years token in document text', async () => {
    mockFetch({
      documents: {
        en: {
          ...siteDocumentFixture,
          summary: `Engineer with ${DEV_YEARS_TOKEN}+ years`,
          basics: {
            ...siteDocumentFixture.basics,
            headline: `${DEV_YEARS_TOKEN} years strong`,
          },
        },
      },
    });
    const { current } = await renderReadySiteData('en');
    const years = String(yearsOfExperience());

    expect(current.document.summary).toBe(`Engineer with ${years}+ years`);
    expect(current.document.basics.headline).toBe(`${years} years strong`);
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
    expect(current.document.skillGroups).toEqual([]);
    expect(current.projects).toEqual([]);
  });

  it('treats a non-list locale entry as an empty project list', async () => {
    mockFetch(
      { documents: { en: siteDocumentFixture } },
      { en: 'nope', 'pt-BR': [{ slug: 'ok', repoUrl: 'https://e.com' }] },
    );
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('api');
    expect(current.projects).toEqual([]);
  });

  it('serves the snapshot when documents is not a record', async () => {
    mockFetch({ documents: 'nope' }, { projects: 'nope' });
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('snapshot');
    expect(current.document.basics.fullName).not.toBe(MINIMAL_FULL_NAME);
  });
});
