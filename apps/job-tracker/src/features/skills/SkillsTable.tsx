import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TableCell,
  TableRow,
  TextField,
} from '@mui/material';
import { EditableRowsTable } from '../../components/EditableRowsTable/EditableRowsTable';
import { useTranslation } from '../../i18n/Provider';
import type { SkillRowDraft } from '../../services/skills';
import { skillGroupDisplayName } from '../../services/skills';
import type {
  SkillGroupDefinition,
  SkillGroupLabels,
} from '../../services/types/skills';
import { DeleteRowButton } from './DeleteRowButton';

interface SkillsTableProps {
  rows: SkillRowDraft[];
  onChange: (rows: SkillRowDraft[]) => void;
  groups: readonly SkillGroupDefinition[];
  groupLabels: readonly SkillGroupLabels[];
  disabled?: boolean | undefined;
}

export function SkillsTable({
  rows,
  onChange,
  groups,
  groupLabels,
  disabled,
}: SkillsTableProps) {
  const { messages, locale } = useTranslation();
  const t = messages.skills;
  const groupName = (name: string) =>
    skillGroupDisplayName(name, groupLabels, locale);
  // Keep a select option for legacy rows whose group left the catalog.
  const optionNames = groups.map((group) => group.name);
  for (const row of rows) {
    if (row.group !== '' && !optionNames.includes(row.group)) {
      optionNames.push(row.group);
    }
  }

  return (
    <EditableRowsTable<SkillRowDraft>
      rows={rows}
      onChange={onChange}
      disabled={disabled}
      minWidth={560}
      emptyText={t.empty}
      addLabel={t.addSkill}
      createRow={() => ({
        id: null,
        name: '',
        group: groups[0]?.name ?? '',
      })}
      headerCells={
        <>
          <TableCell>{t.skillColumn}</TableCell>
          <TableCell>{t.groupColumn}</TableCell>
          <TableCell />
        </>
      }
      renderRow={(row, index, { disabled: rowDisabled, update, remove }) => (
        <TableRow>
          <TableCell sx={{ minWidth: 200 }}>
            <TextField
              size="small"
              fullWidth
              value={row.name}
              disabled={rowDisabled}
              slotProps={{
                htmlInput: {
                  'aria-label': `${t.skillColumn} ${index + 1}`,
                },
              }}
              onChange={(e) => {
                update({ name: e.target.value });
              }}
            />
          </TableCell>
          <TableCell sx={{ minWidth: 180 }}>
            <FormControl size="small" fullWidth>
              <InputLabel>{t.groupColumn}</InputLabel>
              <Select
                value={row.group}
                label={t.groupColumn}
                disabled={rowDisabled || groups.length === 0}
                onChange={(e) => {
                  update({ group: e.target.value });
                }}
              >
                {optionNames.map((name) => (
                  <MenuItem key={name} value={name}>
                    {groupName(name)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </TableCell>
          <TableCell align="right">
            <DeleteRowButton
              item={row.name}
              index={index}
              disabled={rowDisabled}
              onClick={remove}
            />
          </TableCell>
        </TableRow>
      )}
    />
  );
}
