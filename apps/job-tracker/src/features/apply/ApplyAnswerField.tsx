import { Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type {
  ApplyFormField,
  ProposedAnswer,
} from '../../services/types/applyRun';
import { ApplyAnswerActions } from './ApplyAnswerActions';

interface ApplyAnswerFieldProps {
  field: ApplyFormField;
  value: string;
  proposed: ProposedAnswer | undefined;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
  onRedraft: ((key: string) => void) | undefined;
}

interface ApplyAnswerInputProps {
  field: ApplyFormField;
  value: string;
  label: string;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
}

function ApplyAnswerInput({
  field,
  value,
  label,
  disabled,
  onChange,
}: ApplyAnswerInputProps) {
  const { messages } = useTranslation();

  if (field.kind === 'file') {
    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Chip
          size="small"
          variant="outlined"
          label={value === '' ? '—' : value}
          disabled={disabled}
        />
      </Stack>
    );
  }

  if (field.kind === 'select' && field.options.length > 0) {
    return (
      <TextField
        select
        size="small"
        label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(field.key, e.target.value);
        }}
      >
        <MenuItem value="">
          <em>{messages.apply.sources.none}</em>
        </MenuItem>
        {field.options.map((option) => (
          <MenuItem key={option} value={option}>
            {option}
          </MenuItem>
        ))}
      </TextField>
    );
  }

  return (
    <TextField
      size="small"
      label={label}
      value={value}
      disabled={disabled}
      multiline={field.kind === 'textarea'}
      minRows={field.kind === 'textarea' ? 3 : undefined}
      onChange={(e) => {
        onChange(field.key, e.target.value);
      }}
    />
  );
}

export function ApplyAnswerField({
  field,
  value,
  proposed,
  disabled,
  onChange,
  onRedraft,
}: ApplyAnswerFieldProps) {
  const { messages } = useTranslation();
  const label = `${field.label}${field.required ? ` (${messages.apply.review.required})` : ` (${messages.apply.review.optional})`}`;
  const showActions =
    (proposed !== undefined && proposed.source !== 'manual') ||
    (field.kind !== 'file' && value.trim() !== '');

  return (
    <Stack spacing={0.5}>
      <ApplyAnswerInput
        field={field}
        value={value}
        label={label}
        disabled={disabled}
        onChange={onChange}
      />
      {showActions && (
        <ApplyAnswerActions
          field={field}
          value={value}
          proposed={proposed}
          disabled={disabled}
          onRedraft={onRedraft}
        />
      )}
    </Stack>
  );
}
