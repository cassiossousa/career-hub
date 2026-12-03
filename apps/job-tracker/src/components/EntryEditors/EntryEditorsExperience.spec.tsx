import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { CertificationEditor } from './CertificationEditor';
import { EducationEditor } from './EducationEditor';
import {
  certificationEntry,
  clickFirstDelete,
  commitSkill,
  educationEntry,
  experienceEntry,
  firstBulletSkills,
  languageEntry,
  lastCall,
  makeHarness,
  requireChipDelete,
  requireExperience,
  requireSkillsInput,
} from './EntryEditorsFixture';
import { ExperienceEditor } from './ExperienceEditor';
import { LanguageEditor } from './LanguageEditor';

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
