import {
  fetchMock,
  mockFetch,
  mockSiteEndpointFailing,
  requestUrl,
  SITE_ROUTE,
} from './siteDataFixture';

beforeEach(() => {
  fetchMock.mockReset();
});

describe('requestUrl', () => {
  it('returns strings unchanged', () => {
    expect(requestUrl('/api/portfolio/site')).toBe('/api/portfolio/site');
  });

  it('reads href from URL instances', () => {
    expect(requestUrl(new URL('https://api.example/x'))).toBe(
      'https://api.example/x',
    );
  });

  it('reads url from Request instances', () => {
    const request = { url: 'https://api.example/y' } as Request;
    expect(requestUrl(request)).toBe('https://api.example/y');
  });
});

describe('mockFetch edge payloads', () => {
  it('passes a non-record site payload through for normalization to reject', async () => {
    mockFetch('junk-payload');
    const response = await fetchMock('/api/portfolio/site');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toBe('junk-payload');
  });

  it('answers 404 for non-site routes', async () => {
    mockFetch();
    const response = await fetchMock('/api/unrelated');
    expect(response.status).toBe(404);
  });
});

describe('mockSiteEndpointFailing', () => {
  it('answers 404 for non-site routes', async () => {
    mockSiteEndpointFailing();
    const response = await fetchMock('/api/unrelated');
    expect(response.status).toBe(404);
  });

  it('answers 500 on the site route', async () => {
    mockSiteEndpointFailing();
    const response = await fetchMock(SITE_ROUTE);
    expect(response.status).toBe(500);
  });
});
