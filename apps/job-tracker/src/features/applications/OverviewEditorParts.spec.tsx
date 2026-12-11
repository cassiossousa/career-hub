import { fireEvent, render, screen } from '@testing-library/react';
import { makeApplication } from '../../test/fixtures';
import { ProvidersWrapper } from '../../test/TestUtils';
import {
  FollowUpField,
  OverviewDates,
  OverviewSaveRow,
} from './OverviewEditorParts';

describe('OverviewDates', () => {
  it('renders applied and status-change dates', () => {
    const application = makeApplication({
      appliedAt: '2024-01-15T10:00:00.000Z',
      statusChangedAt: '2024-01-16T11:00:00.000Z',
    });
    const { container } = render(<OverviewDates application={application} />, {
      wrapper: ProvidersWrapper,
    });

    const text = container.querySelector('p')?.textContent ?? '';
    expect(text).toBe(
      `Applied at: ${new Date('2024-01-15T10:00:00.000Z').toLocaleDateString('en-US')} | ` +
        `Status changed: ${new Date('2024-01-16T11:00:00.000Z').toLocaleString('en-US')}`,
    );
  });

  it('renders a dash when the application was never applied', () => {
    const application = makeApplication({ appliedAt: null });
    const { container } = render(<OverviewDates application={application} />, {
      wrapper: ProvidersWrapper,
    });

    expect(container.querySelector('p')?.textContent).toMatch(
      /Applied at:\s*-\s*\|/,
    );
  });
});

describe('OverviewSaveRow', () => {
  const baseProps = {
    dirty: false,
    pending: false,
    savedFlash: false,
    saveLabel: 'Save changes',
    savedLabel: 'Saved',
    onSave: jest.fn(),
  };

  beforeEach(() => {
    baseProps.onSave.mockClear();
  });

  it('disables save until the draft is dirty', () => {
    render(<OverviewSaveRow {...baseProps} />, { wrapper: ProvidersWrapper });

    const button = screen.getByRole('button', { name: 'Save changes' });
    expect(button).toHaveAttribute('disabled');
  });

  it('enables save when dirty and fires onSave', () => {
    render(<OverviewSaveRow {...baseProps} dirty />, {
      wrapper: ProvidersWrapper,
    });

    const button = screen.getByRole('button', { name: 'Save changes' });
    expect(button).not.toHaveAttribute('disabled');
    fireEvent.click(button);
    expect(baseProps.onSave).toHaveBeenCalledTimes(1);
  });

  it('stays disabled while the mutation is pending', () => {
    render(<OverviewSaveRow {...baseProps} dirty pending />, {
      wrapper: ProvidersWrapper,
    });

    expect(
      screen.getByRole('button', { name: 'Save changes' }),
    ).toHaveAttribute('disabled');
  });

  it('shows the saved confirmation only after a save', () => {
    const { container, rerender } = render(
      <OverviewSaveRow {...baseProps} dirty />,
      { wrapper: ProvidersWrapper },
    );
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();

    rerender(<OverviewSaveRow {...baseProps} dirty savedFlash />);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(container.textContent).toContain('Saved');
  });
});

describe('FollowUpField', () => {
  it('renders the label and helper text and reports edits', () => {
    const onChange = jest.fn();
    const { container } = render(
      <FollowUpField
        value=""
        onChange={onChange}
        data-agent-id="follow-up-input"
      />,
      { wrapper: ProvidersWrapper },
    );

    const input = screen.getByLabelText('Follow-up');
    expect(
      screen.getByText('Get a reminder to follow up on this application.'),
    ).toBeInTheDocument();
    expect(container.querySelector('label')?.className).toContain(
      'MuiInputLabel-shrink',
    );
    expect(
      container.querySelector('[data-agent-id="follow-up-input"]'),
    ).not.toBeNull();

    fireEvent.change(input, { target: { value: '2024-07-04T10:00' } });
    expect(onChange).toHaveBeenCalledWith('2024-07-04T10:00');
  });
});
