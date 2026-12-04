import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactElement, useState } from 'react';
import type {
  ExperienceEntry,
  PortfolioBasics,
  ProjectEntry,
  SkillGroup,
} from '../../services/types/portfolio';
import type {
  CertificationEntry,
  EducationEntry,
  LanguageEntry,
} from '../../services/types/resume';
import { renderWithProviders } from '../../test/TestUtils';
import { BasicsEditor } from './BasicsEditor';
import { SkillGroupsEditor } from './SkillGroupsEditor';

export async function clickFirstDelete(
  user: ReturnType<typeof userEvent.setup>,
) {
  const button = screen.getAllByRole('button', { name: 'Delete' })[0];
  if (!button) throw new Error('expected delete button');
  await user.click(button);
}

export const basics: PortfolioBasics = {
  fullName: 'Cassio Sousa',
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
  bullets: [{ text: 'Led React migration', skills: ['React'] }],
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

export const skillGroup: SkillGroup = {
  category: 'frontend',
  items: ['React', 'TypeScript'],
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

export function commitSkill(itemsInput: HTMLElement, value: string) {
  fireEvent.change(itemsInput, { target: { value } });
  fireEvent.keyDown(itemsInput, { key: 'Enter' });
}

export function requireExperience(
  calls: ExperienceEntry[][],
  index = 0,
): ExperienceEntry {
  const entry = lastCall(calls)[index];
  if (entry === undefined) throw new Error('expected experience entry');
  return entry;
}

export function firstBulletSkills(calls: ExperienceEntry[][]): string[] {
  const skills = requireExperience(calls).bullets?.[0]?.skills;
  if (skills === undefined) throw new Error('expected bullet skills');
  return skills;
}

export function requireSkillsInput(index = 0): HTMLElement {
  const input = screen.getAllByLabelText('Add item')[index];
  if (!input) throw new Error('expected skills input');
  return input;
}

export function requireChipDelete(): Element {
  const icon = document.querySelector('.MuiChip-deleteIcon');
  if (!icon) throw new Error('expected chip delete icon');
  return icon;
}

export function renderSkillGroupsEditor() {
  const user = userEvent.setup();
  const { Harness, calls } = makeHarness([skillGroup], SkillGroupsEditor);
  renderWithProviders(<Harness />);
  return { user, calls, itemsInput: screen.getByLabelText('Add item') };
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
