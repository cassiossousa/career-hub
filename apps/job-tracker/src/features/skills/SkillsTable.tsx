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
import { skillGroupDisplayName } from '../../services/skillGroups';
import type { SkillRowDraft } from '../../services/skillRows';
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

interface SkillTableRowProps {
  row: SkillRowDraft;
  index: number;
  disabled: boolean | undefined;
  update: (patch: Partial<SkillRowDraft>) => void;
  remove: () => void;
  optionNames: string[];
  groups: readonly SkillGroupDefinition[];
  groupLabels: readonly SkillGroupLabels[];
}

interface GroupSelectCellProps {
  value: string;
  optionNames: string[];
  groupsEmpty: boolean;
  disabled: boolean | undefined;
  groupLabels: readonly SkillGroupLabels[];
  onChange: (group: string) => void;
}

function GroupSelectCell({
  value,
  optionNames,
  groupsEmpty,
  disabled,
  groupLabels,
  onChange,
}: GroupSelectCellProps) {
  const { messages, locale } = useTranslation();
  const t = messages.skills;
  const groupName = (name: string) =>
    skillGroupDisplayName(name, groupLabels, locale);
  return (
    <FormControl size="small" fullWidth>
      <InputLabel>{t.groupColumn}</InputLabel>
      <Select
        value={value}
        label={t.groupColumn}
        disabled={disabled || groupsEmpty}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        {optionNames.map((name) => (
          <MenuItem key={name} value={name}>
            {groupName(name)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function SkillNameCell({
  row,
  index,
  disabled,
  update,
}: Pick<SkillTableRowProps, 'row' | 'index' | 'disabled' | 'update'>) {
  const { messages } = useTranslation();
  const t = messages.skills;
  return (
    <TableCell sx={{ minWidth: 200 }}>
      <TextField
        size="small"
        fullWidth
        value={row.name}
        disabled={disabled}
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
  );
}

function SkillTableRow({
  row,
  index,
  disabled,
  update,
  remove,
  optionNames,
  groups,
  groupLabels,
}: SkillTableRowProps) {
  return (
    <TableRow>
      <SkillNameCell
        row={row}
        index={index}
        disabled={disabled}
        update={update}
      />
      <TableCell sx={{ minWidth: 180 }}>
        <GroupSelectCell
          value={row.group}
          optionNames={optionNames}
          groupsEmpty={groups.length === 0}
          disabled={disabled}
          groupLabels={groupLabels}
          onChange={(group) => {
            update({ group });
          }}
        />
      </TableCell>
      <TableCell align="right">
        <DeleteRowButton
          item={row.name}
          index={index}
          disabled={disabled}
          onClick={remove}
        />
      </TableCell>
    </TableRow>
  );
}

// Keep a select option for legacy rows whose group left the catalog.
function groupOptionNames(
  rows: readonly SkillRowDraft[],
  groups: readonly SkillGroupDefinition[],
): string[] {
  const optionNames = groups.map((group) => group.name);
  for (const row of rows) {
    if (row.group !== '' && !optionNames.includes(row.group)) {
      optionNames.push(row.group);
    }
  }
  return optionNames;
}

export function SkillsTable({
  rows,
  onChange,
  groups,
  groupLabels,
  disabled,
}: SkillsTableProps) {
  const { messages } = useTranslation();
  const t = messages.skills;
  const optionNames = groupOptionNames(rows, groups);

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
      renderRow={(row, index, controls) => (
        <SkillTableRow
          row={row}
          index={index}
          disabled={controls.disabled}
          update={controls.update}
          remove={controls.remove}
          optionNames={optionNames}
          groups={groups}
          groupLabels={groupLabels}
        />
      )}
    />
  );
}
