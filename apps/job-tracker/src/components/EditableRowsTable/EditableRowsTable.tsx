import AddIcon from '@mui/icons-material/Add';
import {
  Button,
  Stack,
  Table,
  TableBody,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Fragment, type ReactNode } from 'react';
import { useListKeys } from '../EntryEditors/entryEditorShared';

interface EditableRowControls<T> {
  disabled?: boolean | undefined;
  update: (patch: Partial<T>) => void;
  remove: () => void;
}

interface EditableRowsTableProps<T extends object> {
  rows: T[];
  onChange: (rows: T[]) => void;
  disabled?: boolean | undefined;
  minWidth: number;
  emptyText: string;
  addLabel: string;
  createRow: () => T;
  /** Header cells, including any trailing action column. */
  headerCells: ReactNode;
  renderRow: (
    row: T,
    index: number,
    controls: EditableRowControls<T>,
  ) => ReactNode;
  'data-agent-id'?: string | undefined;
}

/**
 * Editable rows table shell shared by the row-editor features (skills,
 * facts): empty state, keyed rows, patch/remove helpers, add button.
 */
interface EditableRowsBodyProps<T extends object> {
  rows: T[];
  keys: string[];
  disabled?: boolean | undefined;
  minWidth: number;
  headerCells: ReactNode;
  renderRow: EditableRowsTableProps<T>['renderRow'];
  onUpdate: (index: number, patch: Partial<T>) => void;
  onRemove: (index: number) => void;
}

function EditableRowsBody<T extends object>({
  rows,
  keys,
  disabled,
  minWidth,
  headerCells,
  renderRow,
  onUpdate,
  onRemove,
}: EditableRowsBodyProps<T>) {
  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small" sx={{ minWidth }}>
        <TableHead>
          <TableRow>{headerCells}</TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => (
            <Fragment key={keys[index]}>
              {renderRow(row, index, {
                disabled,
                update: (patch) => {
                  onUpdate(index, patch);
                },
                remove: () => {
                  onRemove(index);
                },
              })}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

interface AddRowButtonProps {
  disabled?: boolean | undefined;
  addLabel: string;
  onAdd: () => void;
}

function AddRowButton({ disabled, addLabel, onAdd }: AddRowButtonProps) {
  return (
    <Button
      variant="outlined"
      size="small"
      startIcon={<AddIcon />}
      disabled={disabled}
      onClick={onAdd}
      sx={{ alignSelf: 'flex-start' }}
      data-agent-id="button-add-label"
    >
      {addLabel}
    </Button>
  );
}

interface RowsContentProps<T extends object> extends EditableRowsBodyProps<T> {
  emptyText: string;
}

function RowsContent<T extends object>({
  rows,
  emptyText,
  ...bodyProps
}: RowsContentProps<T>) {
  if (rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {emptyText}
      </Typography>
    );
  }
  return <EditableRowsBody rows={rows} {...bodyProps} />;
}

export function EditableRowsTable<T extends object>({
  rows,
  onChange,
  disabled,
  minWidth,
  emptyText,
  addLabel,
  createRow,
  headerCells,
  renderRow,
  'data-agent-id': agentId,
}: EditableRowsTableProps<T>) {
  const keys = useListKeys(rows.length);

  const updateAt = (index: number, patch: Partial<T>) => {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const removeAt = (index: number) => {
    onChange(rows.filter((_, i) => i !== index));
  };

  const addRow = () => {
    onChange([...rows, createRow()]);
  };

  return (
    <Stack spacing={1.5} data-agent-id={agentId}>
      <RowsContent
        rows={rows}
        keys={keys}
        disabled={disabled}
        minWidth={minWidth}
        emptyText={emptyText}
        headerCells={headerCells}
        renderRow={renderRow}
        onUpdate={updateAt}
        onRemove={removeAt}
      />
      <AddRowButton disabled={disabled} addLabel={addLabel} onAdd={addRow} />
    </Stack>
  );
}
