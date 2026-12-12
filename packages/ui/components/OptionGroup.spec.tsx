import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expectNoA11yViolations } from '../testkit/a11y';
import { OptionGroup } from './OptionGroup';

const ALPHA = 'alpha';
const BETA = 'beta';
const GAMMA = 'gamma';
const OPTIONS = [ALPHA, BETA, GAMMA] as const;
type Option = (typeof OPTIONS)[number];

function optionLabel(option: Option): string {
  return `Label ${option}`;
}

function getOption(option: Option) {
  return screen.getByLabelText(optionLabel(option));
}

function Harness({ initial = [] as Option[] }: { initial?: Option[] }) {
  const [selected, setSelected] = useState<Option[]>(initial);
  return (
    <OptionGroup<Option>
      label="Pick options"
      options={OPTIONS}
      selected={selected}
      optionLabel={(option) => `Label ${option}`}
      onChange={setSelected}
      data-agent-id="option-group-pick-options"
    />
  );
}

describe('OptionGroup', () => {
  it('renders the group label and every option', () => {
    render(<Harness />);
    expect(screen.getByText('Pick options')).toBeVisible();
    for (const option of OPTIONS) {
      expect(getOption(option)).not.toBeChecked();
    }
  });

  it('checks preselected options', () => {
    render(<Harness initial={[BETA]} />);
    expect(getOption(BETA)).toBeChecked();
    expect(getOption(ALPHA)).not.toBeChecked();
  });

  it('toggles options on and off', async () => {
    const user = userEvent.setup();
    render(<Harness initial={[ALPHA]} />);

    await user.click(getOption(GAMMA));
    expect(getOption(GAMMA)).toBeChecked();
    expect(getOption(ALPHA)).toBeChecked();

    await user.click(getOption(ALPHA));
    expect(getOption(ALPHA)).not.toBeChecked();
    expect(getOption(GAMMA)).toHaveProperty('checked', true);
  });

  it('has no axe violations', async () => {
    const { container } = render(<Harness initial={['beta']} />);
    await expectNoA11yViolations(container);
  });
});
