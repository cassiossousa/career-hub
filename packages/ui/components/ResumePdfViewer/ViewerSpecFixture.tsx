import { render } from '@testing-library/react';
import { PagedResumePdfViewer } from './PagedResumePdfViewer';
import { ResumePdfViewer } from './ResumePdfViewer';
import { RESUME_PDF_SPEC_LABELS } from './specFixtures';
import type { ResumePdfDocument } from './types';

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
