import DeleteIcon from '@mui/icons-material/Delete';
import {
  IconButton,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { EnumSelectField } from '../../components/EnumSelectField/EnumSelectField';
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
  'data-agent-id'?: string | undefined;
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
      data-agent-id={`text-field-key-${ctx.index}`}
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
      data-agent-id={`text-field-value-${ctx.index}`}
    />
  );
}

function FactCategoryCell({ ctx }: { ctx: FactCellContext }) {
  const { messages } = useTranslation();
  const t = messages.facts;
  return (
    <EnumSelectField<FactCategory>
      value={ctx.row.category}
      label={t.categoryColumn}
      options={FACT_CATEGORIES}
      optionLabel={(category) => t.categories[category]}
      disabled={ctx.disabled}
      fullWidth
      onChange={(category) => {
        ctx.onChange({ category });
      }}
      data-agent-id={`enum-select-field-category-${ctx.index}`}
    />
  );
}

function FactSensitivityCell({ ctx }: { ctx: FactCellContext }) {
  const { messages } = useTranslation();
  const t = messages.facts;
  return (
    <EnumSelectField<FactSensitivity>
      value={ctx.row.sensitivity}
      label={t.sensitivityColumn}
      options={FACT_SENSITIVITIES}
      optionLabel={(sensitivity) => t.sensitivities[sensitivity]}
      disabled={ctx.disabled}
      fullWidth
      onChange={(sensitivity) => {
        ctx.onChange({ sensitivity });
      }}
      data-agent-id={`enum-select-field-sensitivity-${ctx.index}`}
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
      data-agent-id={`icon-button-delete-${index}`}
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
  'data-agent-id': agentId,
}: FactRowProps) {
  const ctx: FactCellContext = { row, index, disabled, onChange };
  return (
    <TableRow data-agent-id={agentId}>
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
