import { Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type {
  ApplyFormField,
  ProposedAnswer,
} from '../../services/types/applyRun';
import { ApplyAnswerActions } from './ApplyAnswerActions';
import { ApplySalaryChip } from './ApplySalaryChip';

const SALARY_FIELD_PATTERNS = [
  'salary',
  'compensation',
  'salario',
  'salarial',
  'remuneracao',
];

/** Mirrors the backend canonical-slot patterns for ``salary_expectation``. */
function isSalaryField(field: { key: string; label: string }): boolean {
  const normalized = `${field.key} ${field.label}`
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return SALARY_FIELD_PATTERNS.some((pattern) => normalized.includes(pattern));
}

interface ApplyAnswerFieldProps {
  field: ApplyFormField;
  jobId: number;
  value: string;
  proposed: ProposedAnswer | undefined;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
  onRedraft: ((key: string) => void) | undefined;
  'data-agent-id'?: string | undefined;
}

interface ApplyAnswerInputProps {
  field: ApplyFormField;
  value: string;
  label: string;
  disabled: boolean;
  onChange: (key: string, value: string) => void;
  'data-agent-id'?: string | undefined;
}

function FileAnswerInput({
  label,
  value,
  disabled,
}: {
  label: string;
  value: string;
  disabled: boolean;
}) {
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
    >
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Chip
        size="small"
        variant="outlined"
        label={value === '' ? '-' : value}
        disabled={disabled}
        sx={{
          maxWidth: '100%',
          '& .MuiChip-label': {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },
        }}
      />
    </Stack>
  );
}

function SelectAnswerInput({
  field,
  value,
  label,
  disabled,
  onChange,
  'data-agent-id': agentId,
}: ApplyAnswerInputProps) {
  const { messages } = useTranslation();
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
      data-agent-id={agentId}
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

function TextAnswerInput({
  field,
  value,
  label,
  disabled,
  onChange,
}: ApplyAnswerInputProps) {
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
      data-agent-id="text-field-2"
    />
  );
}

function ApplyAnswerInput({
  field,
  value,
  label,
  disabled,
  onChange,
}: ApplyAnswerInputProps) {
  if (field.kind === 'file') {
    return <FileAnswerInput label={label} value={value} disabled={disabled} />;
  }
  if (field.kind === 'select' && field.options.length > 0) {
    return (
      <SelectAnswerInput
        field={field}
        value={value}
        label={label}
        disabled={disabled}
        onChange={onChange}
        data-agent-id="select-answer-input"
      />
    );
  }
  return (
    <TextAnswerInput
      field={field}
      value={value}
      label={label}
      disabled={disabled}
      onChange={onChange}
      data-agent-id="text-answer-input"
    />
  );
}

function hasAnswerActions(
  field: ApplyFormField,
  value: string,
  proposed: ProposedAnswer | undefined,
): boolean {
  return (
    (proposed !== undefined && proposed.source !== 'manual') ||
    (field.kind !== 'file' && value.trim() !== '')
  );
}

export function ApplyAnswerField({
  field,
  jobId,
  value,
  proposed,
  disabled,
  onChange,
  onRedraft,
  'data-agent-id': agentId,
}: ApplyAnswerFieldProps) {
  const { messages } = useTranslation();
  const label = `${field.label}${field.required ? ` (${messages.apply.review.required})` : ` (${messages.apply.review.optional})`}`;
  const showActions = hasAnswerActions(field, value, proposed);

  return (
    <Stack spacing={0.5}>
      <ApplyAnswerInput
        field={field}
        value={value}
        label={label}
        disabled={disabled}
        onChange={onChange}
        data-agent-id={agentId}
      />
      {isSalaryField(field) && field.kind !== 'file' && (
        <ApplySalaryChip
          jobId={jobId}
          disabled={disabled}
          onApply={(answer) => {
            onChange(field.key, answer);
          }}
        />
      )}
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
