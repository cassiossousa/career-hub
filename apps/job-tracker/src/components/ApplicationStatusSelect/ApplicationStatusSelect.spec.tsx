import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { APPLICATION_STATUS_ORDER } from '../../services/types/application';
import { renderWithProviders } from '../../test/TestUtils';
import { ApplicationStatusSelect } from './ApplicationStatusSelect';

function renderSelect(onChange = jest.fn()) {
  renderWithProviders(
    <ApplicationStatusSelect
      value="applied"
      onChange={onChange}
      data-agent-id="application-status-select"
    />,
  );
  return onChange;
}

describe('ApplicationStatusSelect', () => {
  it('lists every pipeline status as an option', async () => {
    const user = userEvent.setup();
    renderSelect();
    await user.click(screen.getByRole('combobox'));
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(APPLICATION_STATUS_ORDER.length);
  }, 30000);

  it('reports the chosen status through onChange', async () => {
    const user = userEvent.setup();
    const onChange = renderSelect();
    await user.click(screen.getByRole('combobox'));
    const options = await screen.findAllByRole('option');
    const interviewIndex = APPLICATION_STATUS_ORDER.indexOf('interview');
    const interviewOption = options[interviewIndex];
    if (!interviewOption) throw new Error('expected interview option');
    await user.click(interviewOption);
    expect(onChange).toHaveBeenCalledWith('interview');
  }, 30000);
});
