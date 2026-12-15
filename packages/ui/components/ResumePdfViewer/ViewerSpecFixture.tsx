import { render } from '@testing-library/react';
import { PagedResumePdfViewer, ResumePdfViewer } from './ResumePdfViewer';
import type {
  ResumePdfDocument,
  ResumePdfViewerLabels,
  ResumeProjectLayoutLabels,
} from './types';

/** Shared label fixture for the ResumePdfViewer/PagedResume specs. */
export const RESUME_PDF_SPEC_LABELS: ResumePdfViewerLabels = {
  summary: 'Summary',
  experience: 'Experience',
  projects: 'Projects',
  skillGroups: 'Skills',
  education: 'Education',
  certifications: 'Certifications',
  languages: 'Languages',
  repository: 'Repository',
  demo: 'Demo',
};

/** Shared layout-toggle labels for the resume viewer specs. */
export const RESUME_PROJECT_LAYOUT_SPEC_LABELS: ResumeProjectLayoutLabels = {
  group: 'Projects layout',
  single: 'Single column',
  columns: 'Two columns',
};

export const SAMPLE_NAME = 'Ada Lovelace';

export const FULL_DOCUMENT: ResumePdfDocument = {
  schemaVersion: 1,
  basics: {
    fullName: SAMPLE_NAME,
    headline: 'Engineer',
    subtitle: 'Polymath',
    location: 'London',
    links: [{ label: 'Site', url: 'https://example.com' }],
  },
  summary: 'First programmer.',
  experience: [
    {
      company: 'Analytical Engines',
      role: 'Chief Mathematician',
      location: 'London',
      period: '1843-1852',
      bullets: ['Wrote the first algorithm', 'Coined the term'],
    },
  ],
  projects: [
    {
      title: 'Notes on the Engine',
      technologies: ['Notes G', 'Punch cards'],
      repoUrl: 'https://example.com/repo',
      demoUrl: 'https://example.com/demo',
      highlights: ['Translated Menabrea'],
    },
    {
      title: 'Private project',
      highlights: ['No links'],
    },
  ],
  skillGroups: [{ category: 'Languages', items: ['English', 'French'] }],
  education: [
    {
      institution: 'Self-taught',
      degree: 'Mathematics',
      fieldOfStudy: 'Computing',
      period: '1830s',
      details: 'Correspondence course',
    },
  ],
  certifications: [{ name: 'Fellow', issuer: 'Royal Society', year: '1835' }],
  languages: [{ name: 'English', proficiency: 'Native' }, { name: 'French' }],
};

export function renderDocumentTwice(options: {
  printLabel?: string;
  paged?: boolean;
}) {
  const { printLabel, paged } = options;
  const Viewer = paged ? PagedResumePdfViewer : ResumePdfViewer;
  const first = render(
    <Viewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      printLabel={printLabel}
    />,
  );
  const firstHtml = first.container.innerHTML;
  first.unmount();

  const second = render(
    <Viewer
      document={FULL_DOCUMENT}
      labels={{ ...RESUME_PDF_SPEC_LABELS }}
      printLabel={printLabel}
    />,
  );

  return { firstHtml, secondHtml: second.container.innerHTML };
}
