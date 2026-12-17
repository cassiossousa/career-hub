import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockDb } from '../../mocks/mockState';
import { SKILL_GROUPS_QUERY_KEY } from '../../services/api/skills';
import type { SkillGroupDefinition } from '../../services/types/skills';
import { mockApiJson, renderWithProviders } from '../../test/TestUtils';
import { GroupsForm } from './GroupsForm';

const makeGroup = (
  name: string,
  skillCount = 1,
  position = 0,
): SkillGroupDefinition => ({
  name,
  position,
  skillCount,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const GROUPS: SkillGroupDefinition[] = [
  makeGroup('frontend', 6, 0),
  makeGroup('backend', 9, 1),
];

const nameInput = (index: number) =>
  screen.getByLabelText<HTMLInputElement>(`Name ${index}`);

const saveGroups = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: /save groups/i }));
  await waitFor(() => {
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
};

describe('GroupsForm', () => {
  it('renders the group rows with names and skill counts', () => {
    renderWithProviders(<GroupsForm groups={GROUPS} />);
    expect(nameInput(1)).toHaveValue('frontend');
    expect(nameInput(2)).toHaveValue('backend');
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
  });

  it('shows the saved confirmation without calling the API when unchanged', async () => {
    const groupCount = mockDb.skillGroups.length;
    const { container } = renderWithProviders(<GroupsForm groups={GROUPS} />);
    const form = container.querySelector('form');
    if (!form) throw new Error('expected editor form');
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(mockDb.skillGroups).toHaveLength(groupCount);
  }, 30000);

  it('resyncs rows from the fresh query cache after save', async () => {
    const { queryClient } = renderWithProviders(<GroupsForm groups={GROUPS} />);
    queryClient.setQueryData(SKILL_GROUPS_QUERY_KEY, {
      groups: [makeGroup('fresh-group', 4, 9)],
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /add group/i }));
    await user.type(nameInput(3), 'tooling');
    await saveGroups(user);
    expect(await screen.findByLabelText('Name 1')).toHaveValue('fresh-group');
    expect(screen.queryByDisplayValue('frontend')).not.toBeInTheDocument();
  }, 30000);

  it('requires a name for an existing group', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GroupsForm groups={GROUPS} />);
    await user.clear(nameInput(1));
    await user.click(screen.getByRole('button', { name: /save groups/i }));
    expect(
      await screen.findByText('Every saved group needs a name.'),
    ).toBeInTheDocument();
    expect(mockDb.skillGroups.map((g) => g.name)).toContain('frontend');
  }, 30000);

  it.each([
    { typed: 'Bad Name!', message: /lowercase letters, numbers and dashes/i },
    { typed: 'Frontend', message: 'Group names must be unique.' },
  ])(
    'rejects invalid group name "$typed" before calling the API',
    async ({ typed, message }) => {
      const user = userEvent.setup();
      renderWithProviders(<GroupsForm groups={GROUPS} />);
      const input = nameInput(2);
      await user.clear(input);
      await user.type(input, typed);
      await user.click(screen.getByRole('button', { name: /save groups/i }));
      expect(await screen.findByText(message)).toBeInTheDocument();
    },
    30000,
  );

  it('creates a new group', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GroupsForm groups={GROUPS} />);
    await user.click(screen.getByRole('button', { name: /add group/i }));
    await user.type(nameInput(3), 'tooling');
    await saveGroups(user);
    expect(mockDb.skillGroups.map((g) => g.name)).toContain('tooling');
  }, 30000);

  it('renames a group and reassigns its skills', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GroupsForm groups={GROUPS} />);
    const input = nameInput(1);
    await user.clear(input);
    await user.type(input, 'ui');
    await saveGroups(user);
    expect(mockDb.skillGroups.map((g) => g.name)).toContain('ui');
    expect(mockDb.skillGroups.map((g) => g.name)).not.toContain('frontend');
    expect(mockDb.skills.filter((s) => s.group === 'frontend')).toHaveLength(0);
    expect(
      mockDb.skills.filter((s) => s.group === 'ui').length,
    ).toBeGreaterThan(0);
  }, 30000);

  it('deletes a group row that has no skills', async () => {
    mockApiJson('delete', '/api/skill-groups/legacy', {}, 200);
    const user = userEvent.setup();
    renderWithProviders(
      <GroupsForm groups={[...GROUPS, makeGroup('legacy', 0, 2)]} />,
    );
    await user.click(screen.getByRole('button', { name: 'Delete legacy' }));
    await saveGroups(user);
    expect(mockDb.skillGroups.map((g) => g.name)).not.toContain('legacy');
  }, 30000);

  it('disables deleting a group that is still in use', () => {
    renderWithProviders(<GroupsForm groups={GROUPS} />);
    expect(
      screen.getByRole('button', { name: 'Delete frontend' }),
    ).toHaveAttribute('disabled');
    expect(
      screen.getByRole('button', { name: 'Delete backend' }),
    ).toHaveAttribute('disabled');
  });

  it('surfaces an API error when the save fails', async () => {
    mockApiJson(
      'post',
      '/api/skill-groups',
      { error: { code: 'UPSTREAM', message: 'Groups unavailable' } },
      500,
    );
    const user = userEvent.setup();
    renderWithProviders(<GroupsForm groups={GROUPS} />);
    await user.click(screen.getByRole('button', { name: /add group/i }));
    await user.type(nameInput(3), 'tooling');
    await user.click(screen.getByRole('button', { name: /save groups/i }));
    expect(await screen.findByText('Groups unavailable')).toBeInTheDocument();
  }, 30000);
});
