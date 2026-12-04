import type { BrowserContext, Route } from '@playwright/test';
import type {
  ApplyFillPlan,
  ApplyRun,
  FillReportPayload,
} from '../../src/api/types';

export const FAKE_API_ORIGIN = 'https://api.almost-apply.test';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
};

export interface RecordedApiRequest {
  method: string;
  path: string;
  body: unknown;
}

/**
 * Route-intercepted stand-in for job-tracker-api. The extension's API key is
 * a Bearer token and JSON bodies trigger CORS preflights from the
 * chrome-extension:// origin, so OPTIONS is answered like the real API's
 * CORS layer would.
 */
export class FakeJobTrackerApi {
  readonly requests: RecordedApiRequest[] = [];
  readonly reports: FillReportPayload[] = [];
  readonly patches: { runId: number; action: string }[] = [];

  constructor(
    private readonly run: ApplyRun,
    private readonly plan: ApplyFillPlan,
  ) {}

  async install(context: BrowserContext): Promise<void> {
    await context.route(
      (url) => url.origin === FAKE_API_ORIGIN,
      (route) => this.handle(route),
    );
  }

  private fulfillJson(
    route: Route,
    body: unknown,
    status = 200,
  ): Promise<void> {
    return route.fulfill({
      status,
      contentType: 'application/json',
      headers: CORS_HEADERS,
      body: JSON.stringify(body),
    });
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const postData = request.postData();
    const body: unknown = postData ? JSON.parse(postData) : null;
    const url = new URL(request.url());
    this.requests.push({
      method: request.method(),
      path: `${url.pathname}${url.search}`,
      body,
    });

    const segments = url.pathname.split('/').filter(Boolean);
    const runId = Number(segments[2]);
    const action = segments[3];

    if (request.method() === 'GET' && segments.length === 2) {
      await this.fulfillJson(route, { runs: [this.run], total: 1 });
      return;
    }
    if (request.method() === 'POST' && action === 'fill-claim') {
      await this.fulfillJson(route, this.plan);
      return;
    }
    if (request.method() === 'GET' && action === 'fill-plan') {
      await this.fulfillJson(route, this.plan);
      return;
    }
    if (request.method() === 'POST' && action === 'fill-report') {
      this.reports.push(body as FillReportPayload);
      await this.fulfillJson(route, { ...this.run, status: 'filled' });
      return;
    }
    if (request.method() === 'PATCH' && segments.length === 3) {
      const actionBody = body as { action?: string };
      this.patches.push({ runId, action: actionBody.action ?? '' });
      await this.fulfillJson(route, this.run);
      return;
    }
    await this.fulfillJson(
      route,
      { error: { code: 'not_found', message: 'not found', details: {} } },
      404,
    );
  }
}
