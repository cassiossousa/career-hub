import AddIcon from '@mui/icons-material/Add';
import { Button, Stack } from '@mui/material';
import { EntryField } from './EntryFields';
import { emptyToNull, fieldFixed } from './entryEditorShared';

interface AddItemButtonProps {
  label: string;
  disabled?: boolean | undefined;
  onClick: () => void;
  variant?: 'text' | 'outlined' | undefined;
  'data-agent-id'?: string | undefined;
}

export function AddItemButton({
  label,
  disabled,
  onClick,
  variant = 'text',
  'data-agent-id': agentId,
}: AddItemButtonProps) {
  return (
    <Button
      variant={variant}
      size="small"
      startIcon={<AddIcon />}
      disabled={disabled}
      onClick={onClick}
      sx={{ alignSelf: 'flex-start' }}
      data-agent-id={agentId}
    >
      {label}
    </Button>
  );
}

interface DateRangeFieldsProps {
  start: string | null | undefined;
  end: string | null | undefined;
  labels: { start: string; end: string };
  startPlaceholder?: string | undefined;
  endPlaceholder?: string | undefined;
  startRequired?: boolean | undefined;
  startNullable?: boolean | undefined;
  endNullable?: boolean | undefined;
  endDisabled?: boolean | undefined;
  disabled?: boolean | undefined;
  onStart: (value: string | null) => void;
  onEnd: (value: string | null) => void;
}

// Claims a full row on xs so the fieldFixed children can each take their
// own line; 'auto' keeps the shrink-to-fit width at sm+.
const dateRangeStackSx = {
  flexWrap: 'wrap',
  gap: 2,
  width: { xs: '100%', sm: 'auto' },
} as const;

export function DateRangeFields({
  start,
  end,
  labels,
  startPlaceholder,
  endPlaceholder,
  startRequired,
  startNullable,
  endNullable,
  endDisabled,
  disabled,
  onStart,
  onEnd,
}: DateRangeFieldsProps) {
  return (
    <Stack direction="row" sx={dateRangeStackSx}>
      <EntryField
        label={labels.start}
        value={start}
        disabled={disabled}
        onValue={(v) => {
          onStart(startNullable ? emptyToNull(v) : v);
        }}
        placeholder={startPlaceholder}
        required={startRequired}
        sx={fieldFixed}
      />
      <EntryField
        label={labels.end}
        value={end}
        disabled={disabled || endDisabled}
        onValue={(v) => {
          onEnd(endNullable === false ? v : emptyToNull(v));
        }}
        placeholder={endPlaceholder}
        sx={fieldFixed}
      />
    </Stack>
  );
}
