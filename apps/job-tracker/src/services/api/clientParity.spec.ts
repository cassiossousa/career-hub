import { expectApiErrorCode } from '../../test/apiError';
import { apiClient } from './client';
import { jobsResponseSchema } from './schemas/jobSchemas';
import { matchResponseSchema } from './schemas/matchSchemas';

describe('mock api parity', () => {
  const jobCreate = {
    source: 'manual',
    url: 'https://jobs.example.com/manual/parity',
    title: 'Parity Engineer',
    company: 'Parity Inc',
    location: 'Remote',
    area: 'frontend',
    level: 'mid',
  } as const;

  it('rejects duplicate job and application creates', async () => {
    await apiClient.post('/api/jobs', jobCreate);
    await expectApiErrorCode(
      apiClient.post('/api/jobs', jobCreate),
      'conflict',
    );
    await expectApiErrorCode(
      apiClient.post('/api/applications', { jobId: 1 }),
      'conflict',
    );
  });

  it('applies portfolio preset filters and location search', async () => {
    await apiClient.put('/api/portfolio', {
      locale: 'en',
      basics: {
        fullName: 'Parity User',
        headline: 'Engineer',
        subtitle: '',
        location: 'Remote',
        links: [],
      },
      filters: {
        levels: ['senior'],
        areas: ['backend'],
        locations: ['remote'],
        remoteOnly: true,
      },
    });
    const preset = await apiClient.get('/api/jobs?preset=profile&limit=10');
    expect(jobsResponseSchema.parse(preset.data).total).toBe(2);

    const located = await apiClient.get('/api/jobs?location=remote&limit=10');
    expect(jobsResponseSchema.parse(located.data).total).toBeGreaterThan(0);
  });

  it('scores a job and resume through POST /api/match', async () => {
    const response = await apiClient.post('/api/match', {
      algorithm: 'keyword',
      job: jobCreate,
      resume: {
        locale: 'en',
        summary: 'React engineer',
        basics: {
          fullName: 'Parity User',
          headline: 'Frontend Engineer',
          subtitle: '',
          location: 'Remote',
          links: [],
        },
      },
    });
    const result = matchResponseSchema.parse(response.data);
    expect(result.algorithm).toBe('keyword');
    expect(result.baseline.kind).toBe('resume');
  });

  it('locks standalone resume updates for submitted applications', async () => {
    await expectApiErrorCode(
      apiClient.put('/api/resumes/1', {
        locale: 'en',
        summary: 'Locked',
        basics: {
          fullName: 'A',
          headline: 'B',
          subtitle: '',
          location: '',
          links: [],
        },
      }),
      'resume_locked',
    );
  });
});
