import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  INTERVIEW_MODES,
  type InterviewMode,
} from '../../services/types/interview';
import { renderWithProviders } from '../../test/TestUtils';
import { EnumSelectField } from './EnumSelectField';

interface RenderOverrides {
  value?: InterviewMode;
  onChange?: jest.Mock;
  disabled?: boolean;
  fullWidth?: boolean;
  labelId?: string;
}

function renderField(overrides: RenderOverrides = {}) {
  const {
    value = 'video',
    onChange = jest.fn(),
    disabled,
    fullWidth,
    labelId,
  } = overrides;
  renderWithProviders(
    <EnumSelectField<InterviewMode>
      label="Mode"
      labelId={labelId}
      value={value}
      options={INTERVIEW_MODES}
      optionLabel={(option) => `label-${option}`}
      onChange={onChange}
      disabled={disabled}
      fullWidth={fullWidth}
      data-agent-id="enum-select-field-mode"
    />,
  );
  return onChange;
}

describe('EnumSelectField', () => {
  it('lists every option with its label', async () => {
    const user = userEvent.setup();
    renderField();
    await user.click(screen.getByRole('combobox'));
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(INTERVIEW_MODES.length);
    expect(screen.getByText('label-onsite')).toBeInTheDocument();
  }, 30000);

  it('reports the selected enum value through onChange', async () => {
    const user = userEvent.setup();
    const onChange = renderField();
    await user.click(screen.getByRole('combobox'));
    await user.click(
      await screen.findByRole('option', { name: 'label-phone' }),
    );
    expect(onChange).toHaveBeenCalledWith('phone');
  }, 30000);

  it('associates the label with the combobox via labelId', () => {
    renderField({ labelId: 'enum-select-field-mode-label' });
    expect(screen.getByLabelText('Mode')).toBe(screen.getByRole('combobox'));
  });

  it('renders disabled without opening the list', async () => {
    const user = userEvent.setup();
    renderField({ disabled: true });
    const combobox = screen.getByRole('combobox');
    expect(combobox).toHaveAttribute('aria-disabled', 'true');
    await user.click(combobox);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  }, 30000);
});
