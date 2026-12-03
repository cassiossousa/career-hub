import { TableCell, TableRow, TextField } from '@mui/material';
import { EditableRowsTable } from '../../components/EditableRowsTable/EditableRowsTable';
import { useTranslation } from '../../i18n/Provider';
import type { GroupRowDraft } from '../../services/skillGroups';
import { DeleteRowButton } from './DeleteRowButton';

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
      <TableCell sx={{ minWidth: 220 }}>
        <TextField
          size="small"
          fullWidth
          value={row.name}
          disabled={disabled}
          slotProps={{
            htmlInput: {
              'aria-label': `${groupNameColumn} ${index + 1}`,
            },
          }}
          onChange={(e) => {
            update({ name: e.target.value });
          }}
        />
      </TableCell>
      <TableCell sx={{ minWidth: 100 }}>{row.skillCount}</TableCell>
      <TableCell align="right">
        <DeleteRowButton
          item={row.name}
          index={index}
          disabled={disabled === true || inUse}
          title={inUse ? groupInUseHint : undefined}
          onClick={remove}
        />
      </TableCell>
    </TableRow>
  );
}

interface GroupsTableProps {
  rows: GroupRowDraft[];
  onChange: (rows: GroupRowDraft[]) => void;
  disabled?: boolean | undefined;
}

export function GroupsTable({ rows, onChange, disabled }: GroupsTableProps) {
  const { messages } = useTranslation();
  const t = messages.skills;

  return (
    <EditableRowsTable<GroupRowDraft>
      rows={rows}
      onChange={onChange}
      disabled={disabled}
      minWidth={480}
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
    />
  );
}
