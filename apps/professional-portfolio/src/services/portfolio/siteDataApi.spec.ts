import { renderHook, waitFor } from '@testing-library/react';
import snapshotEn from '../../data/portfolio.snapshot.en.json';
import {
  FIXTURE_FULL_NAME,
  fetchMock,
  installSiteDataSpecLifecycle,
  mockFetch,
  mockFetchRejecting,
  mockSiteEndpointFailing,
  mockSiteWithoutProjects,
  PORTUGUESE_FIXTURE_NAME,
  renderReadySiteData,
  requestUrl,
  SITE_ROUTE,
} from '../../test/siteDataFixture';
import { usePortfolioSiteData } from './siteData';

installSiteDataSpecLifecycle();

describe('usePortfolioSiteData API content', () => {
  it('serves API documents and localized projects from one fetch', async () => {
    mockFetch();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('api');
    expect(current.document.basics.fullName).toBe(FIXTURE_FULL_NAME);
    expect(current.document.summary).toBe('Fixture summary text.');
    expect(current.document.skillGroups).toEqual([
      { category: 'frontend', items: ['React', 'TypeScript'] },
      { category: 'backend', items: ['Node.js'] },
    ]);
    expect(current.projects).toHaveLength(2);
    const fixtureApp = current.projects.find((p) => p.slug === 'fixture-app');
    expect(fixtureApp?.stars).toBe(42);
    expect(fixtureApp?.featured).toBe(true);
    expect(current.asOf).toBeNull();
  });

  it('resolves projects per locale from the site payload', async () => {
    mockFetch();
    const en = await renderReadySiteData('en');
    const pt = await renderReadySiteData('pt-BR');

    expect(en.current.projects[0]?.title).toBe('Fixture App');
    expect(pt.current.projects[0]?.title).toBe('Fixture App (pt-BR)');
  });

  it('serves the committed snapshot synchronously before the API resolves', async () => {
    mockFetch();
    const { result } = renderHook(() => usePortfolioSiteData('en'));

    expect(result.current.status).toBe('loading');
    expect(result.current.source).toBe('snapshot');
    expect(result.current.asOf).toBe(snapshotEn.generatedAt);
    expect(result.current.document.basics.fullName).toBe(
      snapshotEn.document.basics.fullName,
    );
    expect(result.current.projects.length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(result.current.status).toBe('ready');
    });
  });

  it('dedupes concurrent loads into a single site fetch', async () => {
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
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.result.current.document.basics.fullName).toBe(
      PORTUGUESE_FIXTURE_NAME,
    );
  });
});

describe('usePortfolioSiteData snapshot fallbacks', () => {
  it('serves the snapshot when the site endpoint fails', async () => {
    mockSiteEndpointFailing();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('snapshot');
    expect(current.asOf).toBe(snapshotEn.generatedAt);
    // Snapshot document is the committed real content, not the fixture.
    expect(current.document.basics.fullName).not.toBe(FIXTURE_FULL_NAME);
    expect(current.projects.length).toBeGreaterThan(0);
  });

  it('serves snapshot projects when the API omits them', async () => {
    mockSiteWithoutProjects();
    const { current } = await renderReadySiteData('en');

    // API document still wins; only the projects list falls back.
    expect(current).toMatchObject({
      source: 'api',
      document: { basics: { fullName: FIXTURE_FULL_NAME } },
    });
    expect(current.projects.length).toBeGreaterThan(0);
  });

  it('serves the snapshot when the API is unreachable', async () => {
    mockFetchRejecting();
    const { current } = await renderReadySiteData('pt-BR');

    expect(current.source).toBe('snapshot');
    expect(current.document.basics.fullName).toBeTruthy();
    expect(current.projects.length).toBeGreaterThan(0);
    expect(current.asOf).toBe(snapshotEn.generatedAt);
  });
});
