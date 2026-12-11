// @regression-guard: SkillsTable edits row names/groups, keeps legacy group options, and emits row add/remove patches.
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SkillRowDraft } from '../../services/skillRows';
import type {
  SkillGroupDefinition,
  SkillGroupLabels,
} from '../../services/types/skills';
import { renderWithProviders } from '../../test/TestUtils';
import { SkillsTable } from './SkillsTable';

const GROUPS: SkillGroupDefinition[] = [
  {
    name: 'frontend',
    position: 0,
    skillCount: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    name: 'backend',
    position: 1,
    skillCount: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const GROUP_LABELS: SkillGroupLabels[] = [
  { group: 'frontend', labels: { en: 'Client' } },
];

const ROWS: SkillRowDraft[] = [
  { id: 1, name: 'React', group: 'frontend' },
  { id: 2, name: 'Django', group: 'legacy-group' },
];

function renderTable(
  overrides: Partial<Parameters<typeof SkillsTable>[0]> = {},
) {
  const onChange = jest.fn<undefined, [SkillRowDraft[]]>();
  renderWithProviders(
    <SkillsTable
      rows={ROWS}
      onChange={onChange}
      groups={GROUPS}
      groupLabels={GROUP_LABELS}
      {...overrides}
    />,
  );
  return { onChange };
}

const skillInput = (index: number) =>
  screen.getByLabelText<HTMLInputElement>(`Skill ${index}`);

describe('SkillsTable', () => {
  it('renders skill names and a group select per row', () => {
    renderTable();
    expect(skillInput(1)).toHaveValue('React');
    expect(skillInput(2)).toHaveValue('Django');
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('emits a name patch when a skill name is edited', () => {
    const { onChange } = renderTable();
    fireEvent.change(skillInput(1), { target: { value: 'Vue' } });
    const lastCall = onChange.mock.calls.at(-1);
    expect(lastCall?.[0]).toEqual([
      { id: 1, name: 'Vue', group: 'frontend' },
      { id: 2, name: 'Django', group: 'legacy-group' },
    ]);
  });

  it('emits a group patch when the group select changes', async () => {
    const user = userEvent.setup();
    const { onChange } = renderTable();
    await user.click(screen.getAllByRole('combobox')[0] as HTMLElement);
    await user.click(await screen.findByRole('option', { name: 'Backend' }));
    const lastCall = onChange.mock.calls.at(-1);
    expect(lastCall?.[0]?.[0]).toEqual({
      id: 1,
      name: 'React',
      group: 'backend',
    });
  });

  it('keeps an option for a legacy group missing from the catalog', async () => {
    const user = userEvent.setup();
    renderTable();
    await user.click(screen.getAllByRole('combobox')[1] as HTMLElement);
    expect(
      await screen.findByRole('option', { name: 'Legacy group' }),
    ).toHaveTextContent('Legacy group');
    expect(screen.getAllByRole('option')).toHaveLength(3);
  });

  it('shows localized group labels instead of raw names', async () => {
    const user = userEvent.setup();
    renderTable();
    await user.click(screen.getAllByRole('combobox')[0] as HTMLElement);
    expect(
      await screen.findByRole('option', { name: 'Client' }),
    ).toHaveTextContent('Client');
    expect(screen.queryAllByRole('option', { name: 'frontend' })).toHaveLength(
      0,
    );
  });

  it('adds a row seeded with the first group', async () => {
    const user = userEvent.setup();
    const { onChange } = renderTable();
    await user.click(screen.getByRole('button', { name: /add skill/i }));
    const lastCall = onChange.mock.calls.at(-1);
    expect(lastCall?.[0]?.at(-1)).toEqual({
      id: null,
      name: '',
      group: 'frontend',
    });
  });

  it('removes a row', async () => {
    const user = userEvent.setup();
    const { onChange } = renderTable();
    await user.click(screen.getByRole('button', { name: 'Delete React' }));
    const lastCall = onChange.mock.calls.at(-1);
    expect(lastCall?.[0]).toEqual([
      { id: 2, name: 'Django', group: 'legacy-group' },
    ]);
  });

  it('disables the group select when there are no groups', () => {
    renderTable({ groups: [] });
    for (const combobox of screen.getAllByRole('combobox')) {
      expect(combobox).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('disables editing when disabled', () => {
    renderTable({ disabled: true });
    expect(skillInput(1)).toHaveAttribute('disabled');
    expect(screen.getByRole('button', { name: /add skill/i })).toHaveAttribute(
      'disabled',
    );
  });
});
