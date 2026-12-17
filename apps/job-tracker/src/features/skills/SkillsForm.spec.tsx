import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  seedSkillGroupLabels,
  seedSkillGroups,
  seedSkills,
} from '../../mocks/seeds/seedSkills';
import { renderWithProviders } from '../../test/TestUtils';
import { SkillsForm } from './SkillsForm';

describe('SkillsForm', () => {
  it('keeps the submitted rows when the skills query cache is empty', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <SkillsForm
        skills={seedSkills}
        groups={seedSkillGroups}
        groupLabels={seedSkillGroupLabels}
      />,
    );
    await screen.findAllByLabelText(/^Skill \d+$/);

    await user.click(screen.getByRole('button', { name: /add skill/i }));
    const inputs = screen.getAllByLabelText(/^Skill \d+$/);
    const last = inputs[inputs.length - 1];
    if (!last) throw new Error('expected new skill input');
    await user.type(last, 'Rust');
    await user.click(screen.getByRole('button', { name: /save skills/i }));

    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Rust')).toBeInTheDocument();
  }, 30000);
});
