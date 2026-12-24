import { routePaths } from './routePaths';
import { legacyRedirectRoute, legacyRedirects } from './routes';

describe('routePaths', () => {
  it('exposes RESTful apply-run detail paths', () => {
    expect(routePaths.applyRun('7')).toBe('/apply-runs/7');
  });
});

describe('legacyRedirects', () => {
  it('redirects legacy /apply/:id to the apply-runs resource', () => {
    const redirect = legacyRedirects.find((r) => r.path === '/apply/:id');
    expect(redirect).toBeDefined();
    if (redirect === undefined) return;

    const route = legacyRedirectRoute(redirect);
    const result = route.loader({ params: { id: '7' } });

    expect(result).toBeInstanceOf(Response);
    if (!(result instanceof Response)) return;
    expect(result.status).toBe(302);
    expect(result.headers.get('Location')).toBe('/apply-runs/7');
  });

  it('tolerates a missing id param', () => {
    const redirect = legacyRedirects.find((r) => r.path === '/apply/:id');
    expect(redirect).toBeDefined();
    if (redirect === undefined) return;

    const route = legacyRedirectRoute(redirect);
    const result = route.loader({ params: {} });

    expect(result).toBeInstanceOf(Response);
    if (!(result instanceof Response)) return;
    expect(result.headers.get('Location')).toBe('/apply-runs/');
  });
});
