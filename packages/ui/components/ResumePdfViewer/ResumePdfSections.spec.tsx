import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import {
  CertificationsSection,
  EducationSection,
  ExperienceSection,
  LanguagesSection,
  ProjectsSection,
  SkillGroupsSection,
} from './ResumePdfSections';
import type {
  ResumePdfCertificationEntry,
  ResumePdfEducationEntry,
  ResumePdfExperienceEntry,
  ResumePdfLanguageEntry,
  ResumePdfProjectEntry,
  ResumePdfSkillGroup,
} from './types';

const ROLE = 'Chief Mathematician';

const EXPERIENCE_ENTRY: ResumePdfExperienceEntry = {
  company: 'Analytical Engines',
  role: ROLE,
  location: 'London',
  period: '1843-1852',
  bullets: ['Wrote the first algorithm'],
};

describe('ExperienceSection', () => {
  it('renders nothing when entries are missing or empty', () => {
    const { container, rerender } = render(
      <ExperienceSection title="Experience" />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(<ExperienceSection title="Experience" entries={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('omits the bullet list when an entry has no bullets', () => {
    const { container } = render(
      <ExperienceSection
        title="Experience"
        entries={[{ ...EXPERIENCE_ENTRY, bullets: [] }]}
      />,
    );

    expect(container.querySelector('ul')).not.toBeInTheDocument();
    expect(container.textContent).toContain(ROLE);
  });

  it('renders entries without the section title when bare', () => {
    const { container } = render(
      <ExperienceSection
        title="Experience"
        entries={[EXPERIENCE_ENTRY]}
        bare
      />,
    );

    expect(container.querySelector('section')).not.toBeInTheDocument();
    expect(container.textContent).not.toContain('Experience');
    expect(container.textContent).toContain(ROLE);
  });
});

const REPOSITORY_LABEL = 'Repository';
const DEMO_LABEL = 'Demo';
const PROJECT_BASE: ResumePdfProjectEntry = {
  title: 'Notes on the Engine',
  highlights: ['Translated Menabrea'],
};
const PROJECT_LABELS = {
  repositoryLabel: REPOSITORY_LABEL,
  demoLabel: DEMO_LABEL,
};

function renderProject(entry: ResumePdfProjectEntry) {
  return render(
    <ProjectsSection title="Projects" entries={[entry]} {...PROJECT_LABELS} />,
  );
}

describe('ProjectsSection', () => {
  it('renders only the repository link when there is no demo URL', () => {
    const { container } = renderProject({
      ...PROJECT_BASE,
      repoUrl: 'https://example.com/repo',
    });

    expect(container.querySelector('a')?.textContent).toBe(REPOSITORY_LABEL);
    expect(container.textContent).not.toContain(DEMO_LABEL);
    expect(container.textContent).not.toContain('-');
  });

  it('renders only the demo link when there is no repository URL', () => {
    const { container } = renderProject({
      ...PROJECT_BASE,
      demoUrl: 'https://example.com/demo',
    });

    expect(container.querySelector('a')?.textContent).toBe(DEMO_LABEL);
    expect(container.textContent).not.toContain(REPOSITORY_LABEL);
  });

  it('separates repository and demo links when both are present', () => {
    const { container } = renderProject({
      ...PROJECT_BASE,
      repoUrl: 'https://example.com/repo',
      demoUrl: 'https://example.com/demo',
    });

    expect(container.querySelectorAll('a')).toHaveLength(2);
    expect(container.textContent).toContain('-');
  });

  it('renders no link row when the project has no URLs', () => {
    const { container } = renderProject(PROJECT_BASE);

    expect(container.querySelector('a')).not.toBeInTheDocument();
  });

  it('omits the technologies meta when the list is empty', () => {
    const { container } = renderProject({ ...PROJECT_BASE, technologies: [] });

    expect(container.querySelector('header')?.textContent).toBe(
      PROJECT_BASE.title,
    );
  });
});

describe('SkillGroupsSection', () => {
  it('renders nothing when groups are missing or all empty', () => {
    const { container, rerender } = render(
      <SkillGroupsSection title="Skills" />,
    );
    expect(container).toBeEmptyDOMElement();

    const groups: ResumePdfSkillGroup[] = [
      { category: 'Tools', items: [] },
      { category: 'Languages', items: [] },
    ];
    rerender(<SkillGroupsSection title="Skills" groups={groups} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('drops empty groups but keeps populated ones', () => {
    const groups: ResumePdfSkillGroup[] = [
      { category: 'Tools', items: [] },
      { category: 'Languages', items: ['English'] },
    ];
    const { container } = render(
      <SkillGroupsSection title="Skills" groups={groups} />,
    );

    expect(container.textContent).toContain('Languages: English');
    expect(container.textContent).not.toContain('Tools');
  });
});

describe('EducationSection', () => {
  const base: ResumePdfEducationEntry = {
    institution: 'Self-taught',
    degree: 'Mathematics',
  };

  it('renders the degree alone when field of study is missing', () => {
    const { container } = render(
      <EducationSection title="Education" entries={[base]} />,
    );

    expect(container.textContent).toContain('Mathematics');
    expect(container.textContent).not.toContain(' - ');
  });

  it('omits period meta and details when they are missing', () => {
    const { container } = render(
      <EducationSection title="Education" entries={[base]} />,
    );

    expect(container.querySelector('header')?.textContent).not.toContain('|');
    expect(container.textContent).not.toContain('Correspondence');
  });
});

describe('CertificationsSection', () => {
  it('omits the year meta when it is missing', () => {
    const entry: ResumePdfCertificationEntry = {
      name: 'Fellow',
      issuer: 'Royal Society',
    };
    const { container } = render(
      <CertificationsSection title="Certifications" entries={[entry]} />,
    );

    expect(container.textContent).toContain('Fellow');
    expect(container.querySelector('header')?.textContent).not.toContain('|');
  });
});

describe('LanguagesSection', () => {
  it('renders nothing when entries are missing or empty', () => {
    const { container, rerender } = render(
      <LanguagesSection title="Languages" />,
    );
    expect(container).toBeEmptyDOMElement();

    const entries: ResumePdfLanguageEntry[] = [];
    rerender(<LanguagesSection title="Languages" entries={entries} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a language without proficiency as just its name', () => {
    const entries: ResumePdfLanguageEntry[] = [{ name: 'French' }];
    const { container } = render(
      <LanguagesSection title="Languages" entries={entries} />,
    );

    expect(container.textContent).toContain('French');
    expect(container.textContent).not.toContain('-');
  });
});
