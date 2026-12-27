import { DATA_TABLE_MIN_WIDTHS } from '@career-hub/ui/theme';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useListKeys } from '../../components/EntryEditors/entryEditorShared';
import { useTranslation } from '../../i18n/Provider';
import { skillGroupDisplayName } from '../../services/skillGroups';
import { type LabelEntry, labelEntryKey } from '../../services/skillLabels';
import type { SkillGroupLabels } from '../../services/types/skills';
import { LOCALES, type Locale } from '../../types/locale';

const LABEL_MAX_LENGTH = 100;

interface LabelTableRowProps {
  row: LabelEntry;
  groupLabels: readonly SkillGroupLabels[];
  localeNames: Record<Locale, string>;
  onLabelChange: (key: string, locale: Locale, value: string) => void;
  disabled?: boolean | undefined;
}

function LabelLocaleCell({
  row,
  loc,
  groupLabels,
  localeNames,
  title,
  kindLabel,
  onLabelChange,
  disabled,
}: {
  row: LabelEntry;
  loc: Locale;
  groupLabels: readonly SkillGroupLabels[];
  localeNames: Record<Locale, string>;
  title: string;
  kindLabel: string;
  onLabelChange: (key: string, locale: Locale, value: string) => void;
  disabled: boolean | undefined;
}) {
  return (
    <TableCell sx={{ minWidth: 160 }}>
      <TextField
        size="small"
        fullWidth
        value={row.labels[loc] ?? ''}
        placeholder={
          row.kind === 'skill'
            ? row.name
            : skillGroupDisplayName(row.group, groupLabels, loc)
        }
        disabled={disabled}
        slotProps={{
          htmlInput: {
            'aria-label': `${kindLabel}: ${title} ${localeNames[loc]}`,
            maxLength: LABEL_MAX_LENGTH,
          },
        }}
        onChange={(e) => {
          onLabelChange(labelEntryKey(row), loc, e.target.value);
        }}
        data-agent-id="text-field"
      />
    </TableCell>
  );
}

function LabelTableRow({
  row,
  groupLabels,
  localeNames,
  onLabelChange,
  disabled,
}: LabelTableRowProps) {
  const { messages, locale } = useTranslation();
  const t = messages.skills;
  const groupName = (group: string) =>
    skillGroupDisplayName(group, groupLabels, locale);
  const title = row.kind === 'skill' ? row.name : groupName(row.group);
  const caption = row.kind === 'skill' ? groupName(row.group) : t.kindGroup;
  const kindLabel = row.kind === 'skill' ? t.kindSkill : t.kindGroup;

  return (
    <TableRow>
      <TableCell sx={{ minWidth: 200 }}>
        <Typography variant="body2">{title}</Typography>
        <Typography variant="caption" color="text.secondary">
          {row.kind === 'skill' ? `${t.kindSkill} | ${caption}` : caption}
        </Typography>
      </TableCell>
      {LOCALES.map((loc) => (
        <LabelLocaleCell
          key={loc}
          row={row}
          loc={loc}
          groupLabels={groupLabels}
          localeNames={localeNames}
          title={title}
          kindLabel={kindLabel}
          onLabelChange={onLabelChange}
          disabled={disabled}
        />
      ))}
    </TableRow>
  );
}

interface LabelsTableProps {
  rows: LabelEntry[];
  groupLabels: readonly SkillGroupLabels[];
  onLabelChange: (key: string, locale: Locale, value: string) => void;
  disabled?: boolean | undefined;
}

export function LabelsTable({
  rows,
  groupLabels,
  onLabelChange,
  disabled,
}: LabelsTableProps) {
  const { messages } = useTranslation();
  const t = messages.skills;
  const keys = useListKeys(rows.length);
  const localeNames = messages.common.locales;

  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table
        size="small"
        sx={(theme) => ({
          minWidth: theme.breakpoints.values[DATA_TABLE_MIN_WIDTHS.compact],
        })}
      >
        <TableHead>
          <TableRow>
            <TableCell>{t.entityColumn}</TableCell>
            {LOCALES.map((loc) => (
              <TableCell key={loc}>{localeNames[loc]}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => (
            <LabelTableRow
              key={keys[index]}
              row={row}
              groupLabels={groupLabels}
              localeNames={localeNames}
              onLabelChange={onLabelChange}
              disabled={disabled}
            />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
