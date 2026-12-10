import { renderHook, waitFor } from '@testing-library/react';
import snapshotEn from '../../data/portfolio.snapshot.en.json';
import {
  FIXTURE_FULL_NAME,
  fetchMock,
  installSiteDataSpecLifecycle,
  mockFetch,
  mockFetchRejecting,
  mockProjectsEndpointFailing,
  mockSiteEndpointFailing,
  PORTUGUESE_FIXTURE_NAME,
  renderReadySiteData,
  requestUrl,
  SITE_ROUTE,
} from '../../test/siteDataFixture';
import { usePortfolioSiteData } from './siteData';

installSiteDataSpecLifecycle();

describe('usePortfolioSiteData API content', () => {
  it('serves API documents and projects when both endpoints succeed', async () => {
    mockFetch();
    const { current } = await renderReadySiteData('en');

    expect(current.source).toBe('api');
    expect(current.document.basics.fullName).toBe(FIXTURE_FULL_NAME);
    expect(current.document.summary).toBe('Fixture summary text.');
    expect(current.document.skillGroups).toEqual([]);
    expect(current.projects).toHaveLength(2);
    const fixtureApp = current.projects.find((p) => p.slug === 'fixture-app');
    expect(fixtureApp?.stars).toBe(42);
    expect(fixtureApp?.featured).toBe(true);
    expect(current.asOf).toBeNull();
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
