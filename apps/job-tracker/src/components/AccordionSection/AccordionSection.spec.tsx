import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { AccordionSection } from './AccordionSection';

describe('AccordionSection', () => {
  it('collapses an expanded section from the bottom control', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AccordionSection title="Summary" defaultExpanded>
        <p>Section body</p>
      </AccordionSection>,
    );

    expect(screen.getByText('Section body')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Collapse' }));
    expect(screen.queryByText('Section body')).not.toBeInTheDocument();
  });

  it('expands a collapsed section from the summary', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AccordionSection title="Summary">
        <p>Section body</p>
      </AccordionSection>,
    );

    expect(screen.queryByText('Section body')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Summary/ }));
    expect(screen.getByText('Section body')).toBeInTheDocument();
  });
});
