import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { AddItemButton, joinedMeta, MetaText } from './HubItemUi';
import { FieldRow } from './HubUi';

describe('HubUi helpers', () => {
  it('joinedMeta joins non-empty parts with a pipe', () => {
    expect(joinedMeta(['a', null, 'b', '', undefined, 'c'])).toBe('a | b | c');
    expect(joinedMeta([null, undefined, ''])).toBe('');
  });
});

describe('HubUi components', () => {
  it('FieldRow renders its children', () => {
    const { container } = renderWithProviders(
      <FieldRow>
        <span>field content</span>
      </FieldRow>,
    );
    expect(screen.getByText('field content')).toBeInTheDocument();
    expect(container.textContent).toBe('field content');
  });

  it('MetaText renders the metadata string', () => {
    const { container } = renderWithProviders(
      <MetaText text="Round 2 | 45 min" />,
    );
    expect(screen.getByText('Round 2 | 45 min')).toBeInTheDocument();
    expect(container.textContent).toBe('Round 2 | 45 min');
  });

  it('AddItemButton fires onClick with its label', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    renderWithProviders(
      <AddItemButton
        label="Add interview"
        onClick={onClick}
        data-agent-id="add-item-button-add-interview"
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Add interview' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
