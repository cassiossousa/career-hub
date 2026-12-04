import type { ExtensionSettings } from './settings';
import type {
  ApplyFillPlan,
  ApplyRun,
  ApplyRunStatus,
  FillReportPayload,
} from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(
  settings: ExtensionSettings,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const base = settings.apiBaseUrl.replace(/\/+$/, '');
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${settings.apiKey}`);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(`${base}${path}`, { ...init, headers });
  if (!response.ok) {
    throw new ApiError(
      response.status,
      `${response.status} ${response.statusText}`,
    );
  }
  return (await response.json()) as T;
}

export function listApplyRuns(
  settings: ExtensionSettings,
  status?: ApplyRunStatus,
): Promise<{ runs: ApplyRun[]; total: number }> {
  const query = status ? `?status=${status}&limit=50` : '?limit=50';
  return apiFetch(settings, `/api/apply-runs${query}`);
}

export function getFillPlan(
  settings: ExtensionSettings,
  runId: number,
): Promise<ApplyFillPlan> {
  return apiFetch(settings, `/api/apply-runs/${runId}/fill-plan`);
}

export function claimFill(
  settings: ExtensionSettings,
  runId: number,
): Promise<ApplyFillPlan> {
  return apiFetch(settings, `/api/apply-runs/${runId}/fill-claim`, {
    method: 'POST',
  });
}

export function reportFill(
  settings: ExtensionSettings,
  runId: number,
  report: FillReportPayload,
): Promise<ApplyRun> {
  return apiFetch(settings, `/api/apply-runs/${runId}/fill-report`, {
    method: 'POST',
    body: JSON.stringify(report),
  });
}

export function testConnection(
  settings: ExtensionSettings,
): Promise<{ runs: ApplyRun[]; total: number }> {
  return apiFetch(settings, '/api/apply-runs?limit=5');
}

export function reviewRun(
  settings: ExtensionSettings,
  runId: number,
  action: 'fill_with_extension' | 'mark_submitted' | 'reject' | 'retry',
): Promise<ApplyRun> {
  return apiFetch(settings, `/api/apply-runs/${runId}`, {
    method: 'PATCH',
    body: JSON.stringify({ action }),
  });
}
