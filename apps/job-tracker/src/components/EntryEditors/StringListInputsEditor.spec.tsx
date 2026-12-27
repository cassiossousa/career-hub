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

function mockCoarsePointer() {
  const original = window.matchMedia.bind(window);
  window.matchMedia = (query: string) => {
    const list = original(query);
    return {
      matches: query.includes('pointer: coarse'),
      media: list.media,
      onchange: list.onchange,
      addEventListener: list.addEventListener.bind(list),
      removeEventListener: list.removeEventListener.bind(list),
      dispatchEvent: list.dispatchEvent.bind(list),
    } as MediaQueryList;
  };
  return () => {
    window.matchMedia = original;
  };
}

describe('coarse pointer reorder buttons', () => {
  it('hides move buttons on fine pointers', () => {
    setup(DEFAULT_ITEMS);

    expect(
      screen.queryByRole('button', { name: 'Move down' }),
    ).not.toBeInTheDocument();
  });

  it('moves an item down via the touch button', () => {
    const restore = mockCoarsePointer();
    try {
      const { onChange } = setup(DEFAULT_ITEMS);
      const downs = screen.getAllByRole('button', { name: 'Move down' });
      const first = downs[0];
      if (!first) throw new Error('expected move down buttons');

      fireEvent.click(first);

      expect(onChange).toHaveBeenCalledWith(['beta', 'alpha']);
    } finally {
      restore();
    }
  });

  it('disables out-of-bounds moves on the first and last rows', () => {
    const restore = mockCoarsePointer();
    try {
      setup(DEFAULT_ITEMS);
      const ups = screen.getAllByRole('button', { name: 'Move up' });
      const downs = screen.getAllByRole('button', { name: 'Move down' });
      const [firstUp, secondUp] = ups;
      const [firstDown, secondDown] = downs;
      if (!firstUp || !secondUp || !firstDown || !secondDown) {
        throw new Error('expected move buttons for both rows');
      }

      expect(firstUp).toBeDisabled();
      expect(secondUp).toBeEnabled();
      expect(firstDown).toBeEnabled();
      expect(secondDown).toBeDisabled();
    } finally {
      restore();
    }
  });
});
