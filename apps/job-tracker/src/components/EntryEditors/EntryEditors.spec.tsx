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
import {
  BasicsEditor,
  CertificationEditor,
  EducationEditor,
  ExperienceEditor,
  LanguageEditor,
  ProjectEditor,
  SkillGroupsEditor,
} from './EntryEditors';

async function clickFirstDelete(user: ReturnType<typeof userEvent.setup>) {
  const button = screen.getAllByRole('button', { name: 'Delete' })[0];
  if (!button) throw new Error('expected delete button');
  await user.click(button);
}

const basics: PortfolioBasics = {
  fullName: 'Cassio Sousa',
  headline: 'Senior Frontend Engineer',
  subtitle: 'React | TypeScript',
  location: 'Remote',
  links: [
    { kind: 'github', url: 'https://github.com/cassiossousa', label: null },
  ],
};

const experienceEntry: ExperienceEntry = {
  company: 'Acme Corp',
  role: 'Senior Frontend Engineer',
  location: 'Remote',
  start: '2021-03',
  end: null,
  bullets: [{ text: 'Led React migration', skills: ['React'] }],
};

const educationEntry: EducationEntry = {
  institution: 'USP',
  degree: 'B.Sc. Computer Science',
  fieldOfStudy: 'Software Engineering',
  start: '2013-02',
  end: '2017-12',
  details: null,
};

const certificationEntry: CertificationEntry = {
  name: 'AWS Certified Developer',
  issuer: 'Amazon',
  url: null,
  year: 2022,
};

const languageEntry: LanguageEntry = { name: 'English', proficiency: 'C1' };

const projectEntry: ProjectEntry = {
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

const skillGroup: SkillGroup = {
  category: 'frontend',
  items: ['React', 'TypeScript'],
};

interface ControlledProps<T> {
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean | undefined;
}

function makeHarness<T>(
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
      />
    );
  }
  return { Harness, calls };
}

function lastCall<T>(calls: T[]): T {
  const last = calls.at(-1);
  if (last === undefined) throw new Error('expected onChange call');
  return last;
}

function commitSkill(itemsInput: HTMLElement, value: string) {
  fireEvent.change(itemsInput, { target: { value } });
  fireEvent.keyDown(itemsInput, { key: 'Enter' });
}

function requireExperience(
  calls: ExperienceEntry[][],
  index = 0,
): ExperienceEntry {
  const entry = lastCall(calls)[index];
  if (entry === undefined) throw new Error('expected experience entry');
  return entry;
}

function firstBulletSkills(calls: ExperienceEntry[][]): string[] {
  const skills = requireExperience(calls).bullets?.[0]?.skills;
  if (skills === undefined) throw new Error('expected bullet skills');
  return skills;
}

function requireSkillsInput(index = 0): HTMLElement {
  const input = screen.getAllByLabelText('Add item')[index];
  if (!input) throw new Error('expected skills input');
  return input;
}

function requireChipDelete(): Element {
  const icon = document.querySelector('.MuiChip-deleteIcon');
  if (!icon) throw new Error('expected chip delete icon');
  return icon;
}

function renderSkillGroupsEditor() {
  const user = userEvent.setup();
  const { Harness, calls } = makeHarness([skillGroup], SkillGroupsEditor);
  renderWithProviders(<Harness />);
  return { user, calls, itemsInput: screen.getByLabelText('Add item') };
}

function setupTwoLinksBasics() {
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

describe('BasicsEditor', () => {
  it('edits scalar fields and links', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness(basics, BasicsEditor);
    renderWithProviders(<Harness />);

    const nameInput = screen.getByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'New Name');
    expect(lastCall(calls).fullName).toBe('New Name');

    await user.click(screen.getByRole('button', { name: /add link/i }));
    expect(lastCall(calls).links).toHaveLength(2);

    await clickFirstDelete(user);
    expect(lastCall(calls).links).toHaveLength(1);
  });

  it('edits link fields', () => {
    const { Harness, calls } = makeHarness(basics, BasicsEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText('URL'), {
      target: { value: 'https://github.com/new' },
    });
    expect(lastCall(calls).links?.[0]?.url).toBe('https://github.com/new');

    fireEvent.change(screen.getByLabelText('Label'), {
      target: { value: 'Work' },
    });
    expect(lastCall(calls).links?.[0]?.label).toBe('Work');
  });

  it('reorders links by dragging the handle onto another row', () => {
    const calls = setupTwoLinksBasics();

    const rows = screen.getAllByRole('listitem');
    const handles = screen.getAllByRole('button', { name: /reorder link/i });
    const firstRow = rows[0];
    const secondHandle = handles[1];
    if (!firstRow || !secondHandle) throw new Error('expected link rows');
    fireEvent.dragStart(secondHandle);
    fireEvent.dragOver(firstRow);
    fireEvent.drop(firstRow);

    expect((lastCall(calls).links ?? []).map((l) => l.url)).toEqual([
      'https://linkedin.com/in/b',
      'https://github.com/a',
    ]);
  });

  it('moves links with arrow keys on the reorder handle', () => {
    const calls = setupTwoLinksBasics();

    const handles = screen.getAllByRole('button', { name: /reorder link/i });
    const [firstHandle, secondHandle] = handles;
    if (!firstHandle || !secondHandle) {
      throw new Error('expected reorder handles');
    }
    fireEvent.keyDown(firstHandle, { key: 'ArrowUp' });
    expect(calls).toHaveLength(0);

    fireEvent.keyDown(secondHandle, { key: 'ArrowUp' });
    expect((lastCall(calls).links ?? []).map((l) => l.url)).toEqual([
      'https://linkedin.com/in/b',
      'https://github.com/a',
    ]);

    fireEvent.keyDown(firstHandle, { key: 'ArrowDown' });
    expect((lastCall(calls).links ?? []).map((l) => l.url)).toEqual([
      'https://github.com/a',
      'https://linkedin.com/in/b',
    ]);
  });
});

describe('ExperienceEditor', () => {
  it('adds entries, edits fields, and manages bullets', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([experienceEntry], ExperienceEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText(/company/i), {
      target: { value: 'New Corp' },
    });
    expect(requireExperience(calls).company).toBe('New Corp');

    fireEvent.change(screen.getByLabelText(/start \(yyyy-mm\)/i), {
      target: { value: '2020-01' },
    });
    expect(requireExperience(calls).start).toBe('2020-01');
    fireEvent.change(screen.getByLabelText(/end \(yyyy-mm/i), {
      target: { value: '' },
    });
    expect(requireExperience(calls).end).toBeNull();

    await user.click(screen.getByRole('button', { name: /add bullet/i }));
    expect(requireExperience(calls).bullets).toHaveLength(2);

    const skillsInput = requireSkillsInput();
    commitSkill(skillsInput, 'Python, Jest');
    expect(firstBulletSkills(calls)).toEqual(['React', 'Python', 'Jest']);
    expect(screen.getByText('Jest')).toBeInTheDocument();

    fireEvent.click(requireChipDelete());
    expect(firstBulletSkills(calls)).toEqual(['Python', 'Jest']);

    const callsBeforeEmptyCommit = calls.length;
    fireEvent.keyDown(skillsInput, { key: 'Enter' });
    expect(calls.length).toBe(callsBeforeEmptyCommit);

    await user.click(screen.getByRole('button', { name: /add experience/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByLabelText(/company/i)).toHaveLength(2);
  });

  it('rejects bullet skills that are not in the catalog', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([experienceEntry], ExperienceEditor);
    renderWithProviders(<Harness />);

    const skillsInput = screen.getAllByLabelText('Add item')[0];
    if (!skillsInput) throw new Error('expected skills input');
    // Wait for the catalog so the restriction is active.
    await user.type(skillsInput, 'Pyth');
    await screen.findByRole('option', { name: 'Python' });
    fireEvent.change(skillsInput, { target: { value: 'Vue' } });
    fireEvent.keyDown(skillsInput, { key: 'Enter' });

    expect(calls).toHaveLength(0);
  });

  it('toggles the present flag and clears the end date', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness(
      [{ ...experienceEntry, present: false, end: '2023-12' }],
      ExperienceEditor,
    );
    renderWithProviders(<Harness />);

    const checkbox = screen.getByRole('checkbox', { name: /present/i });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);
    expect(lastCall(calls)[0]?.present).toBe(true);
    expect(lastCall(calls)[0]?.end).toBeNull();
    expect(screen.getByLabelText(/end \(yyyy-mm/i)).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: /present/i }));
    expect(lastCall(calls)[0]?.present).toBe(false);
    expect(screen.getByLabelText(/end \(yyyy-mm/i)).toBeEnabled();
  });

  it('removes an entry', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([experienceEntry], ExperienceEditor);
    renderWithProviders(<Harness />);
    await clickFirstDelete(user);
    expect(lastCall(calls)).toEqual([]);
  });
});

describe('EducationEditor', () => {
  it('adds and removes entries', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([educationEntry], EducationEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText(/start/i), {
      target: { value: '2020-01' },
    });
    expect(lastCall(calls)[0]?.start).toBe('2020-01');
    fireEvent.change(screen.getByLabelText(/end/i), { target: { value: '' } });
    expect(lastCall(calls)[0]?.end).toBeNull();

    await user.click(screen.getByRole('button', { name: /add education/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByLabelText(/institution/i)).toHaveLength(2);

    await clickFirstDelete(user);
    expect(lastCall(calls)).toHaveLength(1);
    expect(lastCall(calls)[0]?.institution).toBe('');
  });
});

describe('CertificationEditor', () => {
  it('parses the year as a nullable number', () => {
    const { Harness, calls } = makeHarness(
      [certificationEntry],
      CertificationEditor,
    );
    renderWithProviders(<Harness />);

    const yearInput = screen.getByLabelText('Year');
    fireEvent.change(yearInput, { target: { value: '2024' } });
    expect(lastCall(calls)[0]?.year).toBe(2024);

    fireEvent.change(yearInput, { target: { value: '' } });
    expect(lastCall(calls)[0]?.year).toBeNull();

    fireEvent.change(screen.getByLabelText('Issuer'), {
      target: { value: 'Amazon Web Services' },
    });
    expect(lastCall(calls)[0]?.issuer).toBe('Amazon Web Services');
    fireEvent.change(screen.getByLabelText('URL'), {
      target: { value: 'https://aws.amazon.com/cert' },
    });
    expect(lastCall(calls)[0]?.url).toBe('https://aws.amazon.com/cert');
  });
});

describe('LanguageEditor', () => {
  it('adds entries', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([languageEntry], LanguageEditor);
    renderWithProviders(<Harness />);

    await user.click(screen.getByRole('button', { name: /add language/i }));
    expect(lastCall(calls)).toEqual([
      languageEntry,
      { name: '', proficiency: null },
    ]);

    const proficiencyInputs = screen.getAllByLabelText(/proficiency/i);
    const firstProficiency = proficiencyInputs[0];
    if (!firstProficiency) throw new Error('expected proficiency input');
    fireEvent.change(firstProficiency, { target: { value: 'Native' } });
    expect(lastCall(calls)[0]?.proficiency).toBe('Native');
  });
});

describe('ProjectEditor', () => {
  it('adds entries', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([projectEntry], ProjectEditor);
    renderWithProviders(<Harness />);

    await user.click(screen.getByRole('button', { name: /add project/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByLabelText(/slug/i)).toHaveLength(2);
  });

  it('edits urls and string lists', () => {
    const { Harness, calls } = makeHarness([projectEntry], ProjectEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText('Repository URL'), {
      target: { value: 'https://github.com/x/y' },
    });
    expect(lastCall(calls)[0]?.repoUrl).toBe('https://github.com/x/y');

    const highlightInput = screen.getByLabelText('Highlights 1');
    fireEvent.change(highlightInput, { target: { value: 'SSR' } });
    expect(lastCall(calls)[0]?.highlights).toEqual(['SSR']);
    fireEvent.click(screen.getByRole('button', { name: /add highlight/i }));
    fireEvent.change(screen.getByLabelText('Highlights 2'), {
      target: { value: 'CSR' },
    });
    expect(lastCall(calls)[0]?.highlights).toEqual(['SSR', 'CSR']);

    const technologiesInput = screen.getByLabelText('Add item');
    fireEvent.change(technologiesInput, { target: { value: 'Rust' } });
    fireEvent.keyDown(technologiesInput, { key: 'Enter' });
    expect(lastCall(calls)[0]?.technologies).toContain('Rust');
  });

  it('reorders highlights by dragging the handle onto another row', () => {
    const { Harness, calls } = makeHarness(
      [{ ...projectEntry, highlights: ['React', 'TypeScript'] }],
      ProjectEditor,
    );
    renderWithProviders(<Harness />);

    const rows = screen.getAllByRole('listitem');
    const handles = screen.getAllByRole('button', {
      name: /reorder highlight/i,
    });
    const firstRow = rows[0];
    const secondHandle = handles[1];
    if (!firstRow || !secondHandle) {
      throw new Error('expected highlight rows and handles');
    }
    fireEvent.dragStart(secondHandle);
    fireEvent.dragOver(firstRow);
    fireEvent.drop(firstRow);

    expect(lastCall(calls)[0]?.highlights).toEqual(['TypeScript', 'React']);
  });
});

describe('SkillGroupsEditor', () => {
  it('adds groups and renders existing items', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([skillGroup], SkillGroupsEditor);
    renderWithProviders(<Harness />);

    expect(screen.getByText('React')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add skill group/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2);
  });

  it('adds items to a skill group', () => {
    const { calls, itemsInput } = renderSkillGroupsEditor();
    commitSkill(itemsInput, 'Python');
    expect(lastCall(calls)[0]?.items).toEqual([
      'React',
      'TypeScript',
      'Python',
    ]);
  });

  it('rejects skills that are not in the catalog', async () => {
    const { user, calls, itemsInput } = renderSkillGroupsEditor();

    // Wait for the catalog so the restriction is active.
    await user.type(itemsInput, 'Pyth');
    await screen.findByRole('option', { name: 'Python' });
    fireEvent.change(itemsInput, { target: { value: 'Vue' } });
    fireEvent.keyDown(itemsInput, { key: 'Enter' });

    expect(calls).toHaveLength(0);
    commitSkill(itemsInput, 'Python');
    expect(lastCall(calls)[0]?.items).toEqual([
      'React',
      'TypeScript',
      'Python',
    ]);
  });

  it('suggests catalog skills and commits the picked option', async () => {
    const { user, calls, itemsInput } = renderSkillGroupsEditor();

    await user.type(itemsInput, 'jav');
    const option = await screen.findByRole('option', { name: 'Java' });
    await user.click(option);

    expect(lastCall(calls)[0]?.items).toEqual(['React', 'TypeScript', 'Java']);
  });

  it('maps free-typed skill text to the canonical catalog name', async () => {
    const { calls, itemsInput } = renderSkillGroupsEditor();
    fireEvent.change(itemsInput, { target: { value: 'jAvAsCrIpT' } });
    // Wait for the catalog query so canonicalization is active.
    await screen.findByRole('option', { name: 'JavaScript' });
    fireEvent.keyDown(itemsInput, { key: 'Enter' });

    const items = lastCall(calls)[0]?.items;
    expect(items).toContain('JavaScript');
    expect(items).not.toContain('jAvAsCrIpT');
  });
});
