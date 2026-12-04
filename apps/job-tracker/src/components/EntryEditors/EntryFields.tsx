import DeleteIcon from '@mui/icons-material/Delete';
import type { SxProps, Theme } from '@mui/material';
import { IconButton, Stack, TextField } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { EntryUpdater, ListScalar } from './entryEditorShared';
import { emptyToNull } from './entryEditorShared';

interface EntryFieldProps {
  label: string;
  value: ListScalar;
  onValue: (value: string) => void;
  disabled?: boolean | undefined;
  required?: boolean | undefined;
  placeholder?: string | undefined;
  type?: string | undefined;
  multiline?: boolean | undefined;
  rows?: number | undefined;
  size?: 'small' | 'medium' | undefined;
  sx?: SxProps<Theme> | undefined;
  fullWidth?: boolean | undefined;
}

export function EntryField({
  label,
  value,
  onValue,
  disabled,
  required,
  placeholder,
  type,
  multiline,
  rows,
  size,
  sx,
  fullWidth,
}: EntryFieldProps) {
  return (
    <TextField
      label={label}
      value={value ?? ''}
      disabled={disabled}
      required={required}
      placeholder={placeholder}
      type={type}
      multiline={multiline}
      rows={rows}
      size={size}
      fullWidth={fullWidth}
      sx={sx}
      onChange={(e) => {
        onValue(e.target.value);
      }}
      data-agent-id="text-field"
    />
  );
}

/** Field spec for BoundFields: f=entry key, l=label; req=required,
 * nul=empty string becomes null, num=nullable number input,
 * fw=fullWidth, ml=multiline, rows, ph=placeholder, sx=layout. */
export interface BoundFieldSpec<T> {
  f: keyof T & string;
  l: string;
  req?: boolean | undefined;
  nul?: boolean | undefined;
  num?: boolean | undefined;
  fw?: boolean | undefined;
  ml?: boolean | undefined;
  rows?: number | undefined;
  ph?: string | undefined;
  sx?: SxProps<Theme> | undefined;
}

interface BoundFieldsProps<T> {
  entry: T;
  update: EntryUpdater<T>;
  specs: BoundFieldSpec<T>[];
  disabled?: boolean | undefined;
}

function boundFieldValue<T>(entry: T, field: keyof T & string): ListScalar {
  const raw: unknown = entry[field];
  return typeof raw === 'string' ||
    typeof raw === 'number' ||
    raw === null ||
    raw === undefined
    ? raw
    : undefined;
}

function boundFieldParsed<T extends object>(
  spec: BoundFieldSpec<T>,
  v: string,
): ListScalar {
  if (spec.num) return v === '' ? null : Number(v);
  if (spec.nul) return emptyToNull(v);
  return v;
}

interface BoundFieldProps<T extends object> {
  spec: BoundFieldSpec<T>;
  entry: T;
  update: EntryUpdater<T>;
  disabled?: boolean | undefined;
}

function BoundField<T extends object>({
  spec,
  entry,
  update,
  disabled,
}: BoundFieldProps<T>) {
  return (
    <EntryField
      key={spec.f}
      label={spec.l}
      value={boundFieldValue(entry, spec.f)}
      disabled={disabled}
      required={spec.req}
      placeholder={spec.ph}
      type={spec.num ? 'number' : undefined}
      multiline={spec.ml}
      rows={spec.rows}
      fullWidth={spec.fw}
      sx={spec.sx}
      onValue={(v) => {
        update(spec.f, boundFieldParsed(spec, v));
      }}
    />
  );
}

export function BoundFields<T extends object>({
  entry,
  update,
  specs,
  disabled,
}: BoundFieldsProps<T>) {
  return (
    <>
      {specs.map((spec) => (
        <BoundField
          key={spec.f}
          spec={spec}
          entry={entry}
          update={update}
          disabled={disabled}
        />
      ))}
    </>
  );
}

interface RemoveButtonProps {
  disabled?: boolean | undefined;
  onClick: () => void;
  'data-agent-id'?: string | undefined;
}

export function RemoveButton({
  disabled,
  onClick,
  'data-agent-id': agentId,
}: RemoveButtonProps) {
  const { messages } = useTranslation();
  return (
    <IconButton
      aria-label={messages.common.delete}
      disabled={disabled}
      onClick={onClick}
      size="small"
      data-agent-id={agentId ?? 'remove-button'}
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  );
}

export function EntryRow({
  disabled,
  onRemove,
  'data-agent-id': agentId,
}: {
  disabled?: boolean | undefined;
  onRemove: () => void;
  'data-agent-id'?: string | undefined;
}) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
      <RemoveButton
        disabled={disabled}
        onClick={onRemove}
        data-agent-id={agentId}
      />
    </Stack>
  );
}
