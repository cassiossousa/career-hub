import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/TestUtils';
import { StringListEditor } from './StringListEditor';

const suggestions = ['React', 'TypeScript', 'Vue'];

type EditorProps = Parameters<typeof StringListEditor>[0];

function setup(props: Partial<EditorProps> = {}) {
  const onChange = jest.fn();
  const view = renderWithProviders(
    <StringListEditor
      label="Technologies"
      items={[]}
      onChange={onChange}
      {...props}
    />,
  );
  return { onChange, view };
}

it('commits the typed draft with the add button', async () => {
  const user = userEvent.setup();
  const { onChange } = setup();

  await user.type(screen.getByLabelText('Add item'), 'alpha');
  await user.click(screen.getByRole('button', { name: 'Add' }));

  expect(onChange).toHaveBeenCalledWith(['alpha']);
});

it('commits the draft on Enter and ignores other keys', async () => {
  const user = userEvent.setup();
  const { onChange } = setup();
  const input = screen.getByLabelText('Add item');

  await user.type(input, 'be');
  expect(onChange).not.toHaveBeenCalled();

  await user.type(input, 'ta{Enter}');
  expect(onChange).toHaveBeenCalledWith(['beta']);
});

it('does not commit a draft that parses to no items', async () => {
  const user = userEvent.setup();
  const { onChange } = setup();

  await user.type(screen.getByLabelText('Add item'), ',{Enter}');

  expect(onChange).not.toHaveBeenCalled();
});

it('removes an item through its chip delete icon', () => {
  const { onChange, view } = setup({ items: ['React', 'Vue'] });

  const deleteIcons = view.container.querySelectorAll('.MuiChip-deleteIcon');
  const first = deleteIcons[0];
  if (!first) throw new Error('expected chip delete icons');
  fireEvent.click(first);

  expect(onChange).toHaveBeenCalledWith(['Vue']);
});

it('treats undefined items as an empty list', async () => {
  const user = userEvent.setup();
  const { onChange } = setup({ items: undefined });

  await user.type(screen.getByLabelText('Add item'), 'solo{Enter}');

  expect(onChange).toHaveBeenCalledWith(['solo']);
});

it('canonicalizes free text to the catalog spelling', () => {
  const { onChange } = setup({ items: ['Vue'], suggestions });
  const input = screen.getByLabelText('Add item');

  fireEvent.change(input, { target: { value: 'typescript' } });
  fireEvent.keyDown(input, { key: 'Enter' });

  expect(onChange).toHaveBeenCalledWith(['Vue', 'TypeScript']);
});

it('offers catalog options minus existing items and commits a pick', async () => {
  const user = userEvent.setup();
  const { onChange } = setup({ items: ['Vue'], suggestions });

  await user.type(screen.getByLabelText('Add item'), 'Rea');
  await user.click(await screen.findByRole('option', { name: 'React' }));

  expect(onChange).toHaveBeenCalledWith(['Vue', 'React']);
});

it('clears the draft through the autocomplete clear button', async () => {
  const user = userEvent.setup();
  setup({ suggestions });
  const input = screen.getByLabelText('Add item');

  await user.type(input, 'abc');
  await user.click(screen.getByLabelText('Clear'));

  expect(input).toHaveValue('');
});

it('keeps catalog matches and drops the rest when restricted', () => {
  const { onChange } = setup({
    items: [],
    suggestions,
    restrictToSuggestions: true,
  });
  const input = screen.getByLabelText('Add item');

  fireEvent.change(input, { target: { value: 'Angular' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: 'react' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(onChange).toHaveBeenCalledWith(['React']);
});
