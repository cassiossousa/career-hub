import { DATA_TABLE_MIN_WIDTHS } from '@career-hub/ui/theme';
import { TableCell, TableRow } from '@mui/material';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/TestUtils';
import { EditableRowsTable } from './EditableRowsTable';

interface Row {
  name: string;
}

function renderRow(
  row: Row,
  _index: number,
  controls: {
    update: (patch: Partial<Row>) => void;
    remove: () => void;
  },
) {
  return (
    <TableRow>
      <TableCell>{row.name}</TableCell>
      <TableCell>
        <button
          type="button"
          onClick={() => {
            controls.update({ name: 'edited' });
          }}
        >
          patch-row
        </button>
        <button type="button" onClick={controls.remove}>
          drop-row
        </button>
      </TableCell>
    </TableRow>
  );
}

function setup(rows: Row[]) {
  const onChange = jest.fn();
  renderWithProviders(
    <EditableRowsTable<Row>
      rows={rows}
      onChange={onChange}
      minWidth={DATA_TABLE_MIN_WIDTHS.default}
      emptyText="No rows yet"
      addLabel="Add row"
      createRow={() => ({ name: 'fresh' })}
      headerCells={<TableCell>Name</TableCell>}
      renderRow={renderRow}
    />,
  );
  return { onChange };
}

it('shows the empty text when there are no rows', () => {
  setup([]);

  expect(screen.getByText('No rows yet')).toBeInTheDocument();
});

it('patches, removes, and appends rows through the table controls', () => {
  const { onChange } = setup([{ name: 'alpha' }]);

  fireEvent.click(screen.getByRole('button', { name: 'patch-row' }));
  expect(onChange).toHaveBeenLastCalledWith([{ name: 'edited' }]);

  fireEvent.click(screen.getByRole('button', { name: 'drop-row' }));
  expect(onChange).toHaveBeenLastCalledWith([]);

  fireEvent.click(screen.getByRole('button', { name: 'Add row' }));
  expect(onChange).toHaveBeenLastCalledWith([
    { name: 'alpha' },
    { name: 'fresh' },
  ]);
});
