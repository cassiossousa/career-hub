/**
 * Thin typed wrapper over the almost-apply API client. The client and
 * wire types are pure fetch/TS (no wxt imports at runtime), so they are
 * imported straight from the sibling workspace and bundled by esbuild.
 */

import {
  claimFill,
  getFillPlan,
  listApplyRuns,
  reportFill,
} from '../../almost-apply/src/api/client';
import type {
  ApplyFillPlan,
  ApplyRun,
  ApplyRunStatus,
  FillReportPayload,
} from '../../almost-apply/src/api/types';

export interface AgentCredentials {
  apiBaseUrl: string;
  apiKey: string;
}

export interface AgentApi {
  listRuns(
    status?: ApplyRunStatus,
  ): Promise<{ runs: ApplyRun[]; total: number }>;
  getPlan(runId: number): Promise<ApplyFillPlan>;
  claim(runId: number): Promise<ApplyFillPlan>;
  report(runId: number, report: FillReportPayload): Promise<ApplyRun>;
}

export function createAgentApi(credentials: AgentCredentials): AgentApi {
  const settings = credentials;
  return {
    listRuns: (status) => listApplyRuns(settings, status),
    getPlan: (runId) => getFillPlan(settings, runId),
    claim: (runId) => claimFill(settings, runId),
    report: (runId, report) => reportFill(settings, runId, report),
  };
}
