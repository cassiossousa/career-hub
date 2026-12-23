import { renderHook, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';
import { seedApplications } from '../../mocks/seeds/seedApplications';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { server } from '../../mocks/server';
import {
  ApiTestWrapper,
  mockApiCaptureJson,
  waitForQuerySuccess,
} from '../../test/TestUtils';
import type { Application, ApplicationListPage } from '../types/application';
import {
  useApplications,
  useApplicationTracker,
  useCreateApplication,
  useUpdateApplication,
} from './applications';

function currentApps(result: {
  data: ApplicationListPage | undefined;
}): Application[] {
  const data = result.data;
  if (!data) throw new Error('expected applications data');
  return data.applications;
}

describe('applications api', () => {
  it('lists seeded applications', async () => {
    const { result } = renderHook(() => useApplications(), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(currentApps(result.current).length).toBeGreaterThanOrEqual(3);
  });

  it('filters applications by status', async () => {
    const { result } = renderHook(() => useApplications({ status: 'saved' }), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.isSuccess);
    const apps = currentApps(result.current);
    expect(apps.every((a) => a.status === 'saved')).toBe(true);
    expect(apps.length).toBe(
      seedApplications.filter((a) => a.status === 'saved').length,
    );
  });

  it('sends every configured filter param', async () => {
    const capture = mockApiCaptureJson('get', '/api/applications', {
      applications: [],
      total: 0,
    });
    const { result } = renderHook(
      () =>
        useApplications({
          status: 'applied',
          jobId: 3,
          followUp: 'due',
          tag: 'referral',
        }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.isSuccess);

    const query = new URL(capture.requestUrl()).searchParams;
    expect(query.get('status')).toBe('applied');
    expect(query.get('jobId')).toBe('3');
    expect(query.get('followUp')).toBe('due');
    expect(query.get('tag')).toBe('referral');
  });

  it('creates an application and refetches the list', async () => {
    const { result } = renderHook(
      () => ({
        list: useApplications(),
        create: useCreateApplication(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.list.isSuccess);
    const before = currentApps(result.current.list).length;

    result.current.create.mutate({ jobId: 4, status: 'saved' });
    await waitForQuerySuccess(() => result.current.create.isSuccess);

    await waitFor(() => {
      const apps = result.current.list.data;
      expect(apps?.applications.length).toBe(before + 1);
    });
  });

  it('updates an application status', async () => {
    const { result } = renderHook(
      () => ({
        list: useApplications(),
        update: useUpdateApplication(),
      }),
      { wrapper: ApiTestWrapper },
    );
    await waitForQuerySuccess(() => result.current.list.isSuccess);
    const target = currentApps(result.current.list).find(
      (a) => a.status === 'saved',
    );
    if (!target) throw new Error('expected a saved application in seed');

    result.current.update.mutate({
      id: target.id,
      data: {
        status: 'applied',
        appliedAt: new Date().toISOString().slice(0, 10),
      },
    });
    await waitForQuerySuccess(() => result.current.update.isSuccess);

    await waitFor(() => {
      const updated = result.current.list.data?.applications.find(
        (a) => a.id === target.id,
      );
      expect(updated?.status).toBe('applied');
    });
  });

  it('sets and clears followUpAt on an application', async () => {
    const { result } = renderHook(() => useUpdateApplication(), {
      wrapper: ApiTestWrapper,
    });
    const target = seedApplications.find((a) => a.followUpAt === null);
    if (!target) throw new Error('expected an application without followUpAt');

    const followUpAt = new Date(Date.now() + 86400000).toISOString();
    result.current.mutate({ id: target.id, data: { followUpAt } });
    await waitForQuerySuccess(() => result.current.isSuccess);
    expect(result.current.data?.followUpAt).toBe(followUpAt);

    result.current.mutate({ id: target.id, data: { followUpAt: null } });
    await waitFor(() => {
      expect(result.current.data?.followUpAt).toBeNull();
    });
  });
});

describe('useApplicationTracker job resolution', () => {
  it('resolves titles and companies for jobs outside the first jobs page', async () => {
    // Regression: useJobs only returns the first page, so applications
    // whose job fell outside it rendered "Job #N" with no company link.
    const [firstJob] = seedJobs;
    if (firstJob === undefined) throw new Error('expected seed jobs');
    server.use(
      http.get('/api/jobs', () =>
        HttpResponse.json({ jobs: [firstJob], total: 1 }),
      ),
    );
    const { result } = renderHook(() => useApplicationTracker('Job #{id}'), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.applicationsQuery.isSuccess);

    const app = seedApplications.find((a) => a.jobId !== firstJob.id);
    const job = seedJobs.find((j) => j.id === app?.jobId);
    if (app === undefined || job === undefined) {
      throw new Error('expected an application whose job is off-page');
    }

    await waitFor(() => {
      expect(result.current.companyForJob(app.jobId)).toBe(job.company);
      expect(result.current.titleForJob(app.jobId)).toBe(job.title);
      expect(result.current.summaryForJob(app.jobId)?.title).toBe(job.title);
    });
  });

  it('falls back to interpolated title when job summary is missing', async () => {
    const { result } = renderHook(() => useApplicationTracker('Job #{id}'), {
      wrapper: ApiTestWrapper,
    });
    await waitForQuerySuccess(() => result.current.applicationsQuery.isSuccess);

    const title = result.current.titleForJob(99999);
    expect(title).toBe('Job #99999');
  });
});
