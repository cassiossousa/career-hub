import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { BasicsEditor } from './BasicsEditor';
import {
  basics,
  clickFirstDelete,
  lastCall,
  makeHarness,
  setupTwoLinksBasics,
} from './EntryEditorsFixture';

describe('BasicsEditor', () => {
  it('edits scalar fields and links', async () => {
    const user = userEvent.setup();
    const { Harness, calls } = makeHarness(basics, BasicsEditor);
    renderWithProviders(<Harness />);

    const nameInput = screen.getByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'New Name');
    expect(lastCall(calls).fullName).toBe('New Name');

    await user.click(screen.getByRole('button', { name: /add link/i }));
    expect(lastCall(calls).links).toHaveLength(2);

    await clickFirstDelete(user);
    expect(lastCall(calls).links).toHaveLength(1);
  });

  it('edits link fields', () => {
    const { Harness, calls } = makeHarness(basics, BasicsEditor);
    renderWithProviders(<Harness />);

    fireEvent.change(screen.getByLabelText('URL'), {
      target: { value: 'https://github.com/new' },
    });
    expect(lastCall(calls).links?.[0]?.url).toBe('https://github.com/new');

    fireEvent.change(screen.getByLabelText('Label'), {
      target: { value: 'Work' },
    });
    expect(lastCall(calls).links?.[0]?.label).toBe('Work');
  });

  it('reorders links by dragging the handle onto another row', () => {
    const calls = setupTwoLinksBasics();

    const rows = screen.getAllByRole('listitem');
    const handles = screen.getAllByRole('button', { name: /reorder link/i });
    const firstRow = rows[0];
    const secondHandle = handles[1];
    if (!firstRow || !secondHandle) throw new Error('expected link rows');
    fireEvent.dragStart(secondHandle);
    fireEvent.dragOver(firstRow);
    fireEvent.drop(firstRow);

    expect((lastCall(calls).links ?? []).map((l) => l.url)).toEqual([
      'https://linkedin.com/in/b',
      'https://github.com/a',
    ]);
  });

  it('moves links with arrow keys on the reorder handle', () => {
    const calls = setupTwoLinksBasics();

    const handles = screen.getAllByRole('button', { name: /reorder link/i });
    const [firstHandle, secondHandle] = handles;
    if (!firstHandle || !secondHandle) {
      throw new Error('expected reorder handles');
    }
    fireEvent.keyDown(firstHandle, { key: 'ArrowUp' });
    expect(calls).toHaveLength(0);

    fireEvent.keyDown(secondHandle, { key: 'ArrowUp' });
    expect((lastCall(calls).links ?? []).map((l) => l.url)).toEqual([
      'https://linkedin.com/in/b',
      'https://github.com/a',
    ]);

    fireEvent.keyDown(firstHandle, { key: 'ArrowDown' });
    expect((lastCall(calls).links ?? []).map((l) => l.url)).toEqual([
      'https://github.com/a',
      'https://linkedin.com/in/b',
    ]);
  });
});
