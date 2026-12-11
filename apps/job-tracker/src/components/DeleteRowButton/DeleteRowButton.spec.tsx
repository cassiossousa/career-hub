import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { interpolate } from '../../i18n/interpolate';
import { dictionary as en } from '../../i18n/locales/en';
import { renderWithProviders } from '../../test/TestUtils';
import { DeleteRowButton } from './DeleteRowButton';

describe('DeleteRowButton', () => {
  it('labels the button with the item name and fires onClick', async () => {
    const onClick = jest.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <DeleteRowButton item="React" index={0} onClick={onClick} />,
    );

    const button = screen.getByRole('button', { name: /React/ });
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('uses the generic delete label when no item is given', () => {
    renderWithProviders(<DeleteRowButton onClick={() => undefined} />);

    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAccessibleName(
      en.common.delete,
    );
  });

  it('falls back to the row number when the item is blank', () => {
    renderWithProviders(
      <DeleteRowButton item="   " index={2} onClick={() => undefined} />,
    );

    expect(screen.getByRole('button', { name: /3/ })).toHaveAccessibleName(
      interpolate(en.common.deleteItem, { item: '3' }),
    );
  });
});
