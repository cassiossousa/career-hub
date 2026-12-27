import { DATA_TABLE_MIN_WIDTHS } from '@career-hub/ui/theme';
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TableCell,
  TableRow,
} from '@mui/material';
import { DeleteRowButton } from '../../components/DeleteRowButton/DeleteRowButton';
import { EditableRowsTable } from '../../components/EditableRowsTable/EditableRowsTable';
import { useTranslation } from '../../i18n/Provider';
import { skillGroupDisplayName } from '../../services/skillGroups';
import type { SkillRowDraft } from '../../services/skillRows';
import type {
  SkillGroupDefinition,
  SkillGroupLabels,
} from '../../services/types/skills';
import { NameFieldCell } from './NameFieldCell';

interface SkillsTableProps {
  rows: SkillRowDraft[];
  onChange: (rows: SkillRowDraft[]) => void;
  groups: readonly SkillGroupDefinition[];
  groupLabels: readonly SkillGroupLabels[];
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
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
  'data-agent-id'?: string | undefined;
}

function GroupSelectCell({
  value,
  optionNames,
  groupsEmpty,
  disabled,
  groupLabels,
  onChange,
  'data-agent-id': agentId,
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
        data-agent-id={agentId}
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
    <NameFieldCell
      name={row.name}
      index={index}
      disabled={disabled}
      ariaLabel={t.skillColumn}
      onName={(name) => {
        update({ name });
      }}
    />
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
          data-agent-id={`group-select-cell-${index}`}
        />
      </TableCell>
      <TableCell align="right">
        <DeleteRowButton
          item={row.name}
          index={index}
          disabled={disabled}
          onClick={remove}
          data-agent-id={`delete-row-button-${row.name}`}
        />
      </TableCell>
    </TableRow>
  );
}

function emptySkillRow(groups: readonly SkillGroupDefinition[]): SkillRowDraft {
  return { id: null, name: '', group: groups[0]?.name ?? '' };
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
  'data-agent-id': agentId,
}: SkillsTableProps) {
  const { messages } = useTranslation();
  const t = messages.skills;
  const optionNames = groupOptionNames(rows, groups);

  return (
    <EditableRowsTable<SkillRowDraft>
      rows={rows}
      onChange={onChange}
      disabled={disabled}
      minWidth={DATA_TABLE_MIN_WIDTHS.compact}
      emptyText={t.empty}
      addLabel={t.addSkill}
      createRow={() => emptySkillRow(groups)}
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
      data-agent-id={agentId}
    />
  );
}
