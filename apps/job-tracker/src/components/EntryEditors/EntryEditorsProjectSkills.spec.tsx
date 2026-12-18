import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { lastCall, makeHarness, projectEntry } from './EntryEditorsFixture';
import { ProjectEditor } from './ProjectEditor';

describe('ProjectEditor', () => {
  it('adds entries', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness([projectEntry], ProjectEditor);
    renderWithProviders(<Harness />);

    await user.click(screen.getByRole('button', { name: /add project/i }));
    expect(lastCall(calls)).toHaveLength(2);
    expect(screen.getAllByLabelText(/slug/i)).toHaveLength(2);
  });

  it('edits urls and string lists', () => {
    const { Harness, calls } = makeHarness([projectEntry], ProjectEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText('Repository URL'), {
      target: { value: 'https://github.com/x/y' },
    });
    expect(lastCall(calls)[0]?.repoUrl).toBe('https://github.com/x/y');

    const highlightInput = screen.getByLabelText('Highlights 1');
    fireEvent.change(highlightInput, { target: { value: 'SSR' } });
    expect(lastCall(calls)[0]?.highlights).toEqual(['SSR']);
    fireEvent.click(screen.getByRole('button', { name: /add highlight/i }));
    fireEvent.change(screen.getByLabelText('Highlights 2'), {
      target: { value: 'CSR' },
    });
    expect(lastCall(calls)[0]?.highlights).toEqual(['SSR', 'CSR']);

    const technologiesInput = screen.getByLabelText('Add item');
    fireEvent.change(technologiesInput, { target: { value: 'Rust' } });
    fireEvent.keyDown(technologiesInput, { key: 'Enter' });
    expect(lastCall(calls)[0]?.technologies).toContain('Rust');
  });

  it('reorders highlights by dragging the handle onto another row', () => {
    const { Harness, calls } = makeHarness(
      [{ ...projectEntry, highlights: ['React', 'TypeScript'] }],
      ProjectEditor,
    );
    renderWithProviders(<Harness />);

    const rows = screen.getAllByRole('listitem');
    const handles = screen.getAllByRole('button', {
      name: /reorder highlight/i,
    });
    const firstRow = rows[0];
    const secondHandle = handles[1];
    if (!firstRow || !secondHandle) {
      throw new Error('expected highlight rows and handles');
    }
    fireEvent.dragStart(secondHandle);
    fireEvent.dragOver(firstRow);
    fireEvent.drop(firstRow);

    expect(lastCall(calls)[0]?.highlights).toEqual(['TypeScript', 'React']);
  });
});
