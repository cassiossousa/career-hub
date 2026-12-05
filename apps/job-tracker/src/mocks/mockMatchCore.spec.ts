import type { Job } from '../services/types/job';
import type { ResumeDocument } from '../services/types/resume';
import { computeMatch } from './mockMatchCore';

const mockJob: Job = {
  id: 1,
  source: 'other',
  externalId: '123',
  url: 'https://example.com/job',
  title: 'Senior Frontend Engineer',
  company: 'Acme',
  location: 'Remote',
  level: 'senior',
  area: 'frontend',
  postedAt: '2024-01-01T00:00:00Z',
  description: 'Build frontend apps',
  requirements: [
    { classification: 'proven', text: 'React experience', weight: 5 },
    { classification: 'proven', text: 'TypeScript', weight: 3 },
  ],
  tags: [],
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
};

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
      bullets: [{ text: 'Built React apps', skills: ['react', 'typescript'] }],
    },
  ],
  skillGroups: [
    {
      category: 'frontend',
      items: ['React', 'TypeScript'],
    },
  ],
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

describe('mockMatchCore', () => {
  it('computes match with all optional fields present', () => {
    const result = computeMatch(mockJob, mockResume, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('computes match with minimal resume (all optional fields null/undefined)', () => {
    const minimalResume: ResumeDocument = {
      locale: 'en',
      summary: '',
      basics: {
        fullName: 'John Doe',
        headline: null,
        subtitle: null,
        location: null,
        links: undefined,
      },
      experience: undefined,
      skillGroups: undefined,
      projects: undefined,
      schemaVersion: 1,
    };
    const result = computeMatch(mockJob, minimalResume, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
  });

  it('computes match with empty arrays', () => {
    const emptyResume: ResumeDocument = {
      locale: 'en',
      summary: '',
      basics: {
        fullName: 'John Doe',
        headline: '',
        subtitle: '',
        location: '',
        links: [],
      },
      experience: [],
      skillGroups: [],
      projects: [],
      schemaVersion: 1,
    };
    const result = computeMatch(mockJob, emptyResume, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
  });

  it('resolves unknown algorithm to hybrid', () => {
    const result = computeMatch(mockJob, mockResume, 'unknown', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result.algorithm).toBe('hybrid');
  });

  it('resolves valid algorithm as-is', () => {
    const result = computeMatch(mockJob, mockResume, 'keyword', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result.algorithm).toBe('keyword');
  });

  it('handles experience with null location', () => {
    const resumeWithNullLocation: ResumeDocument = {
      ...mockResume,
      experience: [
        {
          company: 'Acme',
          role: 'Engineer',
          location: null,
          start: '2020-01',
          end: null,
          bullets: [{ text: 'Built apps', skills: [] }],
        },
      ],
    };
    const result = computeMatch(mockJob, resumeWithNullLocation, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
  });

  it('handles bullets with null skills', () => {
    const resumeWithNullSkills: ResumeDocument = {
      ...mockResume,
      experience: [
        {
          company: 'Acme',
          role: 'Engineer',
          location: 'Remote',
          start: '2020-01',
          end: null,
          bullets: [{ text: 'Built apps', skills: undefined }],
        },
      ],
    };
    const result = computeMatch(mockJob, resumeWithNullSkills, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
  });

  it('handles skill groups with null items', () => {
    const resumeWithNullItems: ResumeDocument = {
      ...mockResume,
      skillGroups: [
        {
          category: 'frontend',
          items: undefined,
        },
      ],
    };
    const result = computeMatch(mockJob, resumeWithNullItems, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
  });

  it('handles projects with null technologies', () => {
    const resumeWithNullTech: ResumeDocument = {
      ...mockResume,
      projects: [
        {
          slug: 'project',
          title: 'Project',
          summary: 'A project',
          technologies: undefined,
        },
      ],
    };
    const result = computeMatch(mockJob, resumeWithNullTech, 'hybrid', {
      kind: 'resume',
      applicationId: 1,
      locale: 'en',
    });
    expect(result).toBeDefined();
  });
});
