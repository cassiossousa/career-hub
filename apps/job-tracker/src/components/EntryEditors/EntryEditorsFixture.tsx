import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { type ReactElement, useState } from 'react';
import type {
  ExperienceEntry,
  PortfolioBasics,
  ProjectEntry,
} from '../../services/types/portfolio';
import type {
  CertificationEntry,
  EducationEntry,
  LanguageEntry,
} from '../../services/types/resume';
import { renderWithProviders } from '../../test/TestUtils';
import { BasicsEditor } from './BasicsEditor';

export async function clickFirstDelete(
  user: ReturnType<typeof userEvent.setup>,
) {
  const button = screen.getAllByRole('button', { name: 'Delete' })[0];
  if (!button) throw new Error('expected delete button');
  await user.click(button);
}

export const basics: PortfolioBasics = {
  fullName: 'Ada Lovelace',
  headline: 'Senior Frontend Engineer',
  subtitle: 'React | TypeScript',
  location: 'Remote',
  links: [
    { kind: 'github', url: 'https://github.com/cassiossousa', label: null },
  ],
};

export const experienceEntry: ExperienceEntry = {
  company: 'Acme Corp',
  role: 'Senior Frontend Engineer',
  location: 'Remote',
  start: '2021-03',
  end: null,
  bullets: [{ text: 'Led React migration' }],
};

export const educationEntry: EducationEntry = {
  institution: 'USP',
  degree: 'B.Sc. Computer Science',
  fieldOfStudy: 'Software Engineering',
  start: '2013-02',
  end: '2017-12',
  details: null,
};

export const certificationEntry: CertificationEntry = {
  name: 'AWS Certified Developer',
  issuer: 'Amazon',
  url: null,
  year: 2022,
};

export const languageEntry: LanguageEntry = {
  name: 'English',
  proficiency: 'C1',
};

export const projectEntry: ProjectEntry = {
  slug: 'career-hub',
  title: 'Career Hub',
  summary: 'Job tracker monorepo',
  highlights: ['React'],
  repoUrl: null,
  demoUrl: null,
  featured: true,
  technologies: ['TypeScript'],
  topics: [],
  category: null,
  stars: 12,
};

export interface ControlledProps<T> {
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean | undefined;
}

export function makeHarness<T>(
  initial: T,
  Editor: (props: ControlledProps<T>) => ReactElement,
) {
  const calls: T[] = [];
  function Harness() {
    const [value, setValue] = useState(initial);
    return (
      <Editor
        value={value}
        onChange={(next) => {
          calls.push(next);
          setValue(next);
        }}
        data-agent-id="editor"
      />
    );
  }
  return { Harness, calls };
}

export function lastCall<T>(calls: T[]): T {
  const last = calls.at(-1);
  if (last === undefined) throw new Error('expected onChange call');
  return last;
}

export function requireExperience(
  calls: ExperienceEntry[][],
  index = 0,
): ExperienceEntry {
  const entry = lastCall(calls)[index];
  if (entry === undefined) throw new Error('expected experience entry');
  return entry;
}

export function setupTwoLinksBasics() {
  const twoLinks: PortfolioBasics = {
    ...basics,
    links: [
      { kind: 'github', url: 'https://github.com/a', label: null },
      { kind: 'linkedin', url: 'https://linkedin.com/in/b', label: null },
    ],
  };
  const { Harness, calls } = makeHarness(twoLinks, BasicsEditor);
  renderWithProviders(<Harness />);
  return calls;
}
