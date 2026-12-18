import { fireEvent, render, screen } from '@testing-library/react';
import { ResumePdfViewer } from '../components/ResumePdfViewer/ResumePdfViewer';
import type {
  ResumeOutputModeLabels,
  ResumePdfDocument,
  ResumePdfMarginLabels,
  ResumePdfViewerLabels,
  ResumePdfViewerMode,
  ResumeProjectLayoutLabels,
} from '../components/ResumePdfViewer/types';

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
  mode?: ResumePdfViewerMode;
}) {
  const { printLabel, mode } = options;
  const first = render(
    <ResumePdfViewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      printLabel={printLabel}
      mode={mode}
    />,
  );
  const firstHtml = first.container.innerHTML;
  first.unmount();

  const second = render(
    <ResumePdfViewer
      document={FULL_DOCUMENT}
      labels={{ ...RESUME_PDF_SPEC_LABELS }}
      printLabel={printLabel}
      mode={mode}
    />,
  );

  return { firstHtml, secondHtml: second.container.innerHTML };
}

/** Shared output-mode toggle labels for the resume viewer specs. */
export const RESUME_OUTPUT_MODE_SPEC_LABELS: ResumeOutputModeLabels = {
  group: 'Output',
  pdf: 'PDF',
  print: 'Print',
};

/** Shared margin-ruler labels for the resume viewer specs. */
export const RESUME_MARGIN_SPEC_LABELS: ResumePdfMarginLabels = {
  group: 'Page margins',
  leftMargin: 'Left margin',
  rightMargin: 'Right margin',
  topMargin: 'Top margin',
  bottomMargin: 'Bottom margin',
  reset: 'Reset margins',
  menu: 'More options',
  verticalGroup: 'Vertical page margins',
};

export function marginSlider(
  name: 'Left margin' | 'Right margin' | 'Top margin' | 'Bottom margin',
) {
  return screen.getByRole('slider', { name });
}

/** Press ArrowRight once on the left margin slider; returns the slider. */
export function nudgeLeftMargin() {
  const slider = marginSlider('Left margin');
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  return slider;
}

export function expectNoMarginControls() {
  expect(screen.queryByRole('group', { name: 'Page margins' })).toBeNull();
  expect(
    screen.queryByRole('group', { name: 'Vertical page margins' }),
  ).toBeNull();
  expect(screen.queryByRole('button', { name: 'Reset margins' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'More options' })).toBeNull();
}

/** Shared assertion for the flex-column + 24px-gap page stacks. */
export function expectFlexColumnWithGap(element: Element | null) {
  const style = getComputedStyle(element as Element);
  expect(style.display).toBe('flex');
  expect(style.flexDirection).toBe('column');
  expect(style.gap).toBe('24px');
}
