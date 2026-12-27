import { DATA_TABLE_MIN_WIDTHS } from '@career-hub/ui/theme';
import { TableCell, TableRow } from '@mui/material';
import { DeleteRowButton } from '../../components/DeleteRowButton/DeleteRowButton';
import { EditableRowsTable } from '../../components/EditableRowsTable/EditableRowsTable';
import { useTranslation } from '../../i18n/Provider';
import type { GroupRowDraft } from '../../services/skillGroups';
import { NameFieldCell } from './NameFieldCell';

interface GroupRowProps {
  row: GroupRowDraft;
  index: number;
  disabled?: boolean | undefined;
  groupNameColumn: string;
  groupInUseHint: string | undefined;
  update: (patch: Partial<GroupRowDraft>) => void;
  remove: () => void;
}

function GroupRow({
  row,
  index,
  disabled,
  groupNameColumn,
  groupInUseHint,
  update,
  remove,
}: GroupRowProps) {
  const inUse = row.skillCount > 0;
  return (
    <TableRow>
      <NameFieldCell
        name={row.name}
        index={index}
        disabled={disabled}
        ariaLabel={groupNameColumn}
        minWidth={220}
        onName={(name) => {
          update({ name });
        }}
      />
      <TableCell sx={{ minWidth: 100 }}>{row.skillCount}</TableCell>
      <TableCell align="right">
        <DeleteRowButton
          item={row.name}
          index={index}
          disabled={disabled === true || inUse}
          title={inUse ? groupInUseHint : undefined}
          onClick={remove}
          data-agent-id={`delete-row-button-${row.name}`}
        />
      </TableCell>
    </TableRow>
  );
}

interface GroupsTableProps {
  rows: GroupRowDraft[];
  onChange: (rows: GroupRowDraft[]) => void;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

export function GroupsTable({
  rows,
  onChange,
  disabled,
  'data-agent-id': agentId,
}: GroupsTableProps) {
  const { messages } = useTranslation();
  const t = messages.skills;

  return (
    <EditableRowsTable<GroupRowDraft>
      rows={rows}
      onChange={onChange}
      disabled={disabled}
      minWidth={DATA_TABLE_MIN_WIDTHS.compact}
      emptyText={t.groupsEmpty}
      addLabel={t.addGroup}
      createRow={() => ({ original: null, name: '', skillCount: 0 })}
      headerCells={
        <>
          <TableCell>{t.groupNameColumn}</TableCell>
          <TableCell>{t.groupSkillsColumn}</TableCell>
          <TableCell />
        </>
      }
      renderRow={(row, index, { disabled: rowDisabled, update, remove }) => (
        <GroupRow
          row={row}
          index={index}
          disabled={rowDisabled}
          groupNameColumn={t.groupNameColumn}
          groupInUseHint={t.groupInUseHint}
          update={update}
          remove={remove}
        />
      )}
      data-agent-id={agentId}
    />
  );
}
