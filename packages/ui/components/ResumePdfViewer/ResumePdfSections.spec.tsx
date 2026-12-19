import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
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

    expect(container.querySelector('a')?.firstChild?.textContent).toBe(
      REPOSITORY_LABEL,
    );
    expect(container.textContent).not.toContain(DEMO_LABEL);
    expect(container.textContent).not.toContain('-');
  });

  it('renders only the demo link when there is no repository URL', () => {
    const { container } = renderProject({
      ...PROJECT_BASE,
      demoUrl: 'https://example.com/demo',
    });

    expect(container.querySelector('a')?.firstChild?.textContent).toBe(
      DEMO_LABEL,
    );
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

    expect(container.querySelector('header')?.textContent).toBe(
      PROJECT_BASE.title,
    );
    expect(container.querySelector('a')).toBeNull();
  });

  it('omits repository and demo links when showLinks is false', () => {
    const { container } = render(
      <ProjectsSection
        title="Projects"
        entries={[
          {
            ...PROJECT_BASE,
            repoUrl: 'https://example.com/repo',
            demoUrl: 'https://example.com/demo',
          },
        ]}
        showLinks={false}
        {...PROJECT_LABELS}
      />,
    );

    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).not.toContain(REPOSITORY_LABEL);
    expect(container.textContent).not.toContain(DEMO_LABEL);
    expect(container.textContent).toContain(PROJECT_BASE.title);
    expect(container.textContent).toContain('Translated Menabrea');
  });

  it('omits the technologies meta when the list is empty', () => {
    const { container } = renderProject({ ...PROJECT_BASE, technologies: [] });

    expect(container.querySelector('header')?.textContent).toBe(
      PROJECT_BASE.title,
    );
  });

  it('keeps project entries in a single-column stack by default', () => {
    const { container } = render(
      <ProjectsSection
        title="Projects"
        entries={[PROJECT_BASE, { ...PROJECT_BASE, title: 'Second' }]}
        {...PROJECT_LABELS}
      />,
    );

    expect(container.querySelector('.MuiGrid-container')).toBeNull();
    expect(container.querySelectorAll('article')).toHaveLength(2);
  });

  it('lays project entries out in a fixed two-column grid when layout is columns', () => {
    const { container } = render(
      <ProjectsSection
        title="Projects"
        entries={[PROJECT_BASE, { ...PROJECT_BASE, title: 'Second' }]}
        layout="columns"
        {...PROJECT_LABELS}
      />,
    );

    const grid = container.querySelector('.MuiGrid-container');
    expect(grid).not.toBeNull();
    const items = container.querySelectorAll('.MuiGrid-container > *');
    expect(items).toHaveLength(2);
    // Columns are fixed, not viewport-responsive: the A4 page is always
    // 210mm wide, so "two columns" must hold on narrow screens too.
    for (const item of items) {
      // MUI Grid sizes via a width calc, not flex-basis: 6 of 12 columns.
      expect(getComputedStyle(item).width).toContain('100% * 6 /');
      // Column direction stretches each article to the full cell width -
      // row flex would shrink-wrap it and displace the bullet list.
      expect(getComputedStyle(item).flexDirection).toBe('column');
    }
  });
});

describe('SkillGroupsSection', () => {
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

  it('renders nothing when every group is empty or groups are missing', () => {
    const { container, rerender } = render(
      <SkillGroupsSection
        title="Skills"
        groups={[{ category: 'Tools', items: [] }]}
      />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Skills')).not.toBeInTheDocument();

    rerender(<SkillGroupsSection title="Skills" groups={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the group category in bold and the items plain', () => {
    const groups: ResumePdfSkillGroup[] = [
      { category: 'Languages', items: ['English', 'French'] },
    ];
    render(<SkillGroupsSection title="Skills" groups={groups} />);

    const label = screen.getByText('Languages:');
    expect(getComputedStyle(label).fontWeight).toBe('700');

    const items = screen.getByText(/English, French/);
    expect(getComputedStyle(items).fontWeight).not.toBe('700');

    // The label is inline inside the body2 bullet: it must not inflate the
    // line box with body1 metrics (larger font + taller line-height).
    const labelStyle = getComputedStyle(label);
    const itemsStyle = getComputedStyle(items);
    expect(labelStyle.fontSize).toBe(itemsStyle.fontSize);
    expect(labelStyle.lineHeight).toBe(itemsStyle.lineHeight);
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

  it('renders the period in the entry meta when present', () => {
    const { container } = render(
      <EducationSection
        title="Education"
        entries={[{ ...base, period: '1830s' }]}
      />,
    );

    expect(container.textContent).toContain('1830s');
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
  it('renders a language without proficiency as just its name', () => {
    const entries: ResumePdfLanguageEntry[] = [{ name: 'French' }];
    const { container } = render(
      <LanguagesSection title="Languages" entries={entries} />,
    );

    expect(container.textContent).toContain('French');
    expect(container.textContent).not.toContain('-');
  });

  it('renders nothing when entries are empty or missing', () => {
    const { container, rerender } = render(
      <LanguagesSection title="Languages" entries={[]} />,
    );

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Languages')).not.toBeInTheDocument();

    rerender(<LanguagesSection title="Languages" entries={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the language name in bold and the proficiency plain', () => {
    const entries: ResumePdfLanguageEntry[] = [
      { name: 'English', proficiency: 'Fluent' },
    ];
    render(<LanguagesSection title="Languages" entries={entries} />);

    const name = screen.getByText('English');
    expect(getComputedStyle(name).fontWeight).toBe('700');

    const proficiency = screen.getByText(/Fluent/);
    expect(getComputedStyle(proficiency).fontWeight).not.toBe('700');

    const nameStyle = getComputedStyle(name);
    const proficiencyStyle = getComputedStyle(proficiency);
    expect(nameStyle.fontSize).toBe(proficiencyStyle.fontSize);
    expect(nameStyle.lineHeight).toBe(proficiencyStyle.lineHeight);
  });
});
