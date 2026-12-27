import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/TestUtils';
import { EntryList } from './EntryList';

interface Item {
  title: string;
}

const createItem = (): Item => ({ title: 'fresh' });

function renderItem(
  item: Item,
  update: (key: 'title', value: string) => void,
  updateMany: (patch: Partial<Item>) => void,
) {
  return (
    <div>
      <span>{item.title}</span>
      <button
        type="button"
        onClick={() => {
          update('title', 'patched');
        }}
      >
        patch-field
      </button>
      <button
        type="button"
        onClick={() => {
          updateMany({ title: 'bulk' });
        }}
      >
        patch-many
      </button>
    </div>
  );
}

function setup(props: { items?: Item[]; agentId?: string } = {}) {
  const onChange = jest.fn();
  renderWithProviders(
    <EntryList<Item>
      items={props.items}
      createItem={createItem}
      onChange={onChange}
      renderItem={renderItem}
      addLabel="Add entry"
      {...(props.agentId === undefined
        ? {}
        : { 'data-agent-id': props.agentId })}
    />,
  );
  return { onChange };
}

it('appends a created item when items is undefined and no agent id is set', () => {
  const { onChange } = setup();

  fireEvent.click(screen.getByRole('button', { name: 'Add entry' }));

  expect(onChange).toHaveBeenCalledWith([{ title: 'fresh' }]);
});

it('updates, bulk-updates, and removes entries', () => {
  const { onChange } = setup({ items: [{ title: 'alpha' }], agentId: 'list' });

  fireEvent.click(screen.getByRole('button', { name: 'patch-field' }));
  expect(onChange).toHaveBeenLastCalledWith([{ title: 'patched' }]);

  fireEvent.click(screen.getByRole('button', { name: 'patch-many' }));
  expect(onChange).toHaveBeenLastCalledWith([{ title: 'bulk' }]);

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(onChange).toHaveBeenLastCalledWith([]);
});
