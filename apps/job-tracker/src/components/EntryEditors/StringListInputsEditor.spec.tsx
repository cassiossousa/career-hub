import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/TestUtils';
import { StringListInputsEditor } from './StringListInputsEditor';

const DEFAULT_ITEMS = ['alpha', 'beta'];

function setup(items: string[] | undefined) {
  const onChange = jest.fn();
  renderWithProviders(
    <StringListInputsEditor
      label="Highlights"
      items={items}
      onChange={onChange}
      addLabel="Add highlight"
      reorderLabel="Reorder highlight"
    />,
  );
  return { onChange };
}

it('appends an empty row through the add button', () => {
  const { onChange } = setup(undefined);

  fireEvent.click(screen.getByRole('button', { name: 'Add highlight' }));

  expect(onChange).toHaveBeenCalledWith(['']);
});

it('edits an item in place', () => {
  const { onChange } = setup(DEFAULT_ITEMS);

  fireEvent.change(screen.getByLabelText('Highlights 1'), {
    target: { value: 'gamma' },
  });

  expect(onChange).toHaveBeenCalledWith(['gamma', 'beta']);
});

it('removes an item through its delete button', () => {
  const { onChange } = setup(DEFAULT_ITEMS);
  const deletes = screen.getAllByRole('button', { name: 'Delete' });
  const first = deletes[0];
  if (!first) throw new Error('expected delete buttons');

  fireEvent.click(first);

  expect(onChange).toHaveBeenCalledWith(['beta']);
});

it('reorders items with arrow keys on the drag handle', () => {
  const { onChange } = setup(DEFAULT_ITEMS);
  const handles = screen.getAllByRole('button', {
    name: 'Reorder highlight',
  });
  const [firstHandle, secondHandle] = handles;
  if (!firstHandle || !secondHandle) {
    throw new Error('expected reorder handles');
  }

  fireEvent.keyDown(firstHandle, { key: 'ArrowUp' });
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.keyDown(secondHandle, { key: 'ArrowUp' });
  expect(onChange).toHaveBeenCalledWith(['beta', 'alpha']);
});
