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
import { useListKeys } from '../../components/EntryEditors/EntryEditors';
import { useTranslation } from '../../i18n/Provider';
import {
  type LabelEntry,
  labelEntryKey,
  skillGroupDisplayName,
} from '../../services/skills';
import type { SkillGroupLabels } from '../../services/types/skills';
import { LOCALES, type Locale } from '../../types/i18n';

const LABEL_MAX_LENGTH = 100;

const fallbackLabel = (
  entry: LabelEntry,
  locale: Locale,
  groupLabels: readonly SkillGroupLabels[],
) => {
  if (entry.kind === 'skill') return entry.name;
  return skillGroupDisplayName(entry.group, groupLabels, locale);
};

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
  const { messages, locale } = useTranslation();
  const t = messages.skills;
  const keys = useListKeys(rows.length);
  const localeNames = messages.common.locales;
  const groupName = (group: string) =>
    skillGroupDisplayName(group, groupLabels, locale);

  const entityLabel = (entry: LabelEntry) => {
    const kind = entry.kind === 'skill' ? t.kindSkill : t.kindGroup;
    const title = entry.kind === 'skill' ? entry.name : groupName(entry.group);
    return `${kind}: ${title}`;
  };

  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small" sx={{ minWidth: 520 }}>
        <TableHead>
          <TableRow>
            <TableCell>{t.entityColumn}</TableCell>
            {LOCALES.map((loc) => (
              <TableCell key={loc}>{localeNames[loc]}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => {
            const title =
              row.kind === 'skill' ? row.name : groupName(row.group);
            const caption =
              row.kind === 'skill' ? groupName(row.group) : t.kindGroup;
            return (
              <TableRow key={keys[index]}>
                <TableCell sx={{ minWidth: 200 }}>
                  <Typography variant="body2">{title}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {row.kind === 'skill'
                      ? `${t.kindSkill} · ${caption}`
                      : caption}
                  </Typography>
                </TableCell>
                {LOCALES.map((loc) => (
                  <TableCell key={loc} sx={{ minWidth: 160 }}>
                    <TextField
                      size="small"
                      fullWidth
                      value={row.labels[loc] ?? ''}
                      placeholder={fallbackLabel(row, loc, groupLabels)}
                      disabled={disabled}
                      slotProps={{
                        htmlInput: {
                          'aria-label': `${entityLabel(row)} ${localeNames[loc]}`,
                          maxLength: LABEL_MAX_LENGTH,
                        },
                      }}
                      onChange={(e) => {
                        onLabelChange(labelEntryKey(row), loc, e.target.value);
                      }}
                    />
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
