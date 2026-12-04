import { TableCell, TextField } from '@mui/material';

interface NameFieldCellProps {
  name: string;
  index: number;
  disabled: boolean | undefined;
  /** Column label used in the input's aria-label (`<label> <n>`). */
  ariaLabel: string;
  minWidth?: number | undefined;
  onName: (name: string) => void;
}

/** Editable name TextField inside a table cell - shared by the skills tables. */
export function NameFieldCell({
  name,
  index,
  disabled,
  ariaLabel,
  minWidth = 200,
  onName,
}: NameFieldCellProps) {
  return (
    <TableCell sx={{ minWidth }}>
      <TextField
        size="small"
        fullWidth
        value={name}
        disabled={disabled}
        slotProps={{
          htmlInput: { 'aria-label': `${ariaLabel} ${index + 1}` },
        }}
        onChange={(e) => {
          onName(e.target.value);
        }}
        data-agent-id={`text-field-${index}-${name}`}
      />
    </TableCell>
  );
}
