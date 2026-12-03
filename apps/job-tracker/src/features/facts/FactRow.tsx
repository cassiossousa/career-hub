import DeleteIcon from '@mui/icons-material/Delete';
import {
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { interpolate } from '../../i18n/interpolate';
import { useTranslation } from '../../i18n/Provider';
import {
  FACT_KEY_MAX_LENGTH,
  FACT_VALUE_MAX_LENGTH,
  type FactRowDraft,
} from '../../services/facts';
import {
  FACT_CATEGORIES,
  FACT_SENSITIVITIES,
  type FactCategory,
  type FactSensitivity,
} from '../../services/types/facts';

interface FactRowProps {
  row: FactRowDraft;
  index: number;
  disabled?: boolean | undefined;
  onChange: (patch: Partial<FactRowDraft>) => void;
  onRemove: () => void;
}

interface FactCellContext {
  row: FactRowDraft;
  index: number;
  disabled: boolean | undefined;
  onChange: (patch: Partial<FactRowDraft>) => void;
}

function FactKeyCell({ ctx }: { ctx: FactCellContext }) {
  const { messages } = useTranslation();
  const t = messages.facts;
  if (!ctx.row.isNew) {
    return (
      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
        {ctx.row.key}
      </Typography>
    );
  }
  return (
    <TextField
      size="small"
      fullWidth
      value={ctx.row.key}
      disabled={ctx.disabled}
      placeholder="work_authorization"
      slotProps={{
        htmlInput: {
          'aria-label': `${t.keyColumn} ${ctx.index + 1}`,
          maxLength: FACT_KEY_MAX_LENGTH,
        },
      }}
      onChange={(e) => {
        ctx.onChange({ key: e.target.value });
      }}
    />
  );
}

function FactValueCell({ ctx }: { ctx: FactCellContext }) {
  const { messages } = useTranslation();
  const t = messages.facts;
  return (
    <TextField
      size="small"
      fullWidth
      value={ctx.row.value}
      disabled={ctx.disabled}
      slotProps={{
        htmlInput: {
          'aria-label': `${t.valueColumn} ${ctx.index + 1}`,
          maxLength: FACT_VALUE_MAX_LENGTH,
        },
      }}
      onChange={(e) => {
        ctx.onChange({ value: e.target.value });
      }}
    />
  );
}

interface FactSelectCellProps<T extends string> {
  value: T;
  label: string;
  options: readonly T[];
  optionLabel: (option: T) => string;
  disabled?: boolean | undefined;
  onChange: (value: T) => void;
}

function FactSelectCell<T extends string>({
  value,
  label,
  options,
  optionLabel,
  disabled,
  onChange,
}: FactSelectCellProps<T>) {
  return (
    <FormControl size="small" fullWidth>
      <InputLabel>{label}</InputLabel>
      <Select
        value={value}
        label={label}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value as T);
        }}
      >
        {options.map((option) => (
          <MenuItem key={option} value={option}>
            {optionLabel(option)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function FactCategoryCell({ ctx }: { ctx: FactCellContext }) {
  const { messages } = useTranslation();
  const t = messages.facts;
  return (
    <FactSelectCell<FactCategory>
      value={ctx.row.category}
      label={t.categoryColumn}
      options={FACT_CATEGORIES}
      optionLabel={(category) => t.categories[category]}
      disabled={ctx.disabled}
      onChange={(category) => {
        ctx.onChange({ category });
      }}
    />
  );
}

function FactSensitivityCell({ ctx }: { ctx: FactCellContext }) {
  const { messages } = useTranslation();
  const t = messages.facts;
  return (
    <FactSelectCell<FactSensitivity>
      value={ctx.row.sensitivity}
      label={t.sensitivityColumn}
      options={FACT_SENSITIVITIES}
      optionLabel={(sensitivity) => t.sensitivities[sensitivity]}
      disabled={ctx.disabled}
      onChange={(sensitivity) => {
        ctx.onChange({ sensitivity });
      }}
    />
  );
}

function FactDeleteCell({
  row,
  index,
  disabled,
  onRemove,
}: Pick<FactRowProps, 'row' | 'index' | 'disabled' | 'onRemove'>) {
  const { messages } = useTranslation();
  return (
    <IconButton
      aria-label={interpolate(messages.common.deleteItem, {
        item: row.key.trim() === '' ? `${index + 1}` : row.key.trim(),
      })}
      disabled={disabled}
      onClick={onRemove}
      size="small"
    >
      <DeleteIcon fontSize="small" />
    </IconButton>
  );
}

export function FactRow({
  row,
  index,
  disabled,
  onChange,
  onRemove,
}: FactRowProps) {
  const ctx: FactCellContext = { row, index, disabled, onChange };
  return (
    <TableRow>
      <TableCell sx={{ minWidth: 160 }}>
        <FactKeyCell ctx={ctx} />
      </TableCell>
      <TableCell sx={{ minWidth: 160 }}>
        <FactCategoryCell ctx={ctx} />
      </TableCell>
      <TableCell sx={{ minWidth: 220 }}>
        <FactValueCell ctx={ctx} />
      </TableCell>
      <TableCell sx={{ minWidth: 140 }}>
        <FactSensitivityCell ctx={ctx} />
      </TableCell>
      <TableCell align="right">
        <FactDeleteCell
          row={row}
          index={index}
          disabled={disabled}
          onRemove={onRemove}
        />
      </TableCell>
    </TableRow>
  );
}
