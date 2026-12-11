import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { AccordionSection } from './AccordionSection';

const BODY_TEXT = 'Section body';

describe('AccordionSection', () => {
  it('collapses an expanded section from the bottom control', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AccordionSection title="Summary" defaultExpanded>
        <p>{BODY_TEXT}</p>
      </AccordionSection>,
    );

    expect(screen.getByText(BODY_TEXT)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Collapse' }));
    expect(screen.queryByText(BODY_TEXT)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Summary/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('expands a collapsed section from the summary', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AccordionSection title="Summary">
        <p>{BODY_TEXT}</p>
      </AccordionSection>,
    );

    expect(screen.queryByText(BODY_TEXT)).not.toBeInTheDocument();
    const summary = screen.getByRole('button', { name: /Summary/ });
    expect(summary).toHaveAttribute('aria-expanded', 'false');
    await user.click(summary);
    expect(screen.getByText(BODY_TEXT)).toBeInTheDocument();
    expect(summary).toHaveAttribute('aria-expanded', 'true');
  });
});
