import type { Job } from '../services/types/job';
import type { ResumeDocument } from '../services/types/resume';
import { computeMatch, type SearchableDoc } from './mockMatchCore';
import { seedJobs } from './seeds/seedJobs';

const mockJob = seedJobs[0];
if (!mockJob) throw new Error('No seed jobs');

const BASELINE = { kind: 'resume' as const, applicationId: 1, locale: 'en' };

const mockResume: ResumeDocument = {
  locale: 'en',
  summary: 'Senior frontend engineer',
  basics: {
    fullName: 'John Doe',
    headline: 'Engineer',
    subtitle: 'Developer',
    location: 'Remote',
    links: [{ kind: 'github', label: 'GitHub', url: 'https://github.com' }],
  },
  experience: [
    {
      company: 'Acme',
      role: 'Engineer',
      location: 'Remote',
      start: '2020-01',
      end: null,
      bullets: [{ text: 'Built React apps' }],
    },
  ],
  skillGroups: [{ category: 'frontend', items: ['React', 'TypeScript'] }],
  projects: [
    {
      slug: 'project',
      title: 'Project',
      summary: 'A project',
      technologies: ['react'],
    },
  ],
  schemaVersion: 1,
};

const minimalDoc = (overrides: Partial<ResumeDocument>): ResumeDocument => ({
  locale: 'en',
  summary: '',
  basics: {
    fullName: 'John Doe',
    headline: null,
    subtitle: null,
    location: null,
    links: undefined,
  },
  ...overrides,
});

describe('mockMatchCore', () => {
  it('computes a bounded score for a full resume', () => {
    const result = computeMatch(mockJob, mockResume, 'hybrid', BASELINE);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('handles minimal and empty documents', () => {
    for (const doc of [
      minimalDoc({}),
      minimalDoc({
        basics: { ...minimalDoc({}).basics, links: [] },
        experience: [],
        skillGroups: [],
        projects: [],
      }),
    ]) {
      expect(computeMatch(mockJob, doc, 'hybrid', BASELINE)).toBeDefined();
    }
  });

  it('handles docs without a summary and degenerate requirement weights', () => {
    const doc: SearchableDoc = {
      basics: { fullName: 'No Summary', links: [] },
    };
    const noWeightJob: Job = {
      ...mockJob,
      requirements: [{ text: 'react', classification: 'proven' }],
    };
    const zeroWeightJob: Job = {
      ...mockJob,
      requirements: [{ text: 'x', classification: 'proven', weight: 0 }],
    };
    for (const job of [noWeightJob, zeroWeightJob]) {
      expect(computeMatch(job, doc, 'hybrid', BASELINE)).toBeDefined();
    }
  });

  it('handles null fields inside experience and projects', () => {
    const doc = minimalDoc({
      experience: [
        {
          company: 'Acme',
          role: 'Engineer',
          location: null,
          start: '2020-01',
          end: null,
          bullets: [{ text: 'Built apps' }],
        },
        { company: 'Beta', role: 'Dev', start: '2021-01' },
      ],
      skillGroups: [{ category: 'frontend', items: undefined }],
      projects: [
        { slug: 'p', title: 'P', summary: 'S', technologies: undefined },
      ],
    });
    expect(computeMatch(mockJob, doc, 'hybrid', BASELINE)).toBeDefined();
  });

  it('resolves unknown algorithms to hybrid and keeps valid ones', () => {
    expect(
      computeMatch(mockJob, mockResume, 'unknown', BASELINE).algorithm,
    ).toBe('hybrid');
    expect(
      computeMatch(mockJob, mockResume, 'keyword', BASELINE).algorithm,
    ).toBe('keyword');
  });
});
