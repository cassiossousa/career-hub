// @regression-guard: installFetchStub routes registered URLs and rejects unstubbed fetches
import { installFetchStub, jsonResponse } from './fetchStub';

const fetchStub = installFetchStub();
const ROUTE = 'apply-runs';
const ROUTE_URL = 'https://api.test/api/apply-runs';

describe('installFetchStub', () => {
  it('resolves a registered route with its JSON body', async () => {
    fetchStub.respond(ROUTE, { runs: [1], total: 1 });
    const res = await fetchStub(`${ROUTE_URL}?x=1`);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ runs: [1], total: 1 });
  });

  it('honours a non-2xx status from respond', async () => {
    fetchStub.respond(ROUTE, { error: 'nope' }, 503);
    const res = await fetchStub(ROUTE_URL);
    expect(res.ok).toBe(false);
    expect(res.status).toBe(503);
  });

  it('supports respondWith for custom Response impls', async () => {
    fetchStub.respondWith(ROUTE, () => jsonResponse({ custom: true }));
    const res = await fetchStub(ROUTE_URL);
    await expect(res.json()).resolves.toEqual({ custom: true });
  });

  it('matches routes registered with respondWith returning a promise', async () => {
    fetchStub.respondWith(ROUTE, () =>
      Promise.resolve(jsonResponse({ ok: 1 })),
    );
    const res = await fetchStub(ROUTE_URL);
    await expect(res.json()).resolves.toEqual({ ok: 1 });
  });

  it('rejects loudly on an unstubbed URL', async () => {
    await expect(fetchStub('https://api.test/api/unknown')).rejects.toThrow(
      'unstubbed fetch: https://api.test/api/unknown',
    );
  });

  it('accepts URL and Request inputs', async () => {
    fetchStub.respond(ROUTE, { via: 'url' });
    const fromUrl = await fetchStub(new URL(ROUTE_URL));
    await expect(fromUrl.json()).resolves.toEqual({ via: 'url' });

    fetchStub.respond('jobs', { via: 'request' });
    const fromRequest = await fetchStub(
      new Request('https://api.test/api/jobs'),
    );
    await expect(fromRequest.json()).resolves.toEqual({ via: 'request' });
  });
});
