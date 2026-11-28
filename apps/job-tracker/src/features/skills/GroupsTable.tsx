import { TableCell, TableRow, TextField } from '@mui/material';
import { EditableRowsTable } from '../../components/EditableRowsTable/EditableRowsTable';
import { useTranslation } from '../../i18n/Provider';
import type { GroupRowDraft } from '../../services/skills';
import { DeleteRowButton } from './DeleteRowButton';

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
      renderRow={(row, index, { disabled: rowDisabled, update, remove }) => {
        const inUse = row.skillCount > 0;
        return (
          <TableRow>
            <TableCell sx={{ minWidth: 220 }}>
              <TextField
                size="small"
                fullWidth
                value={row.name}
                disabled={rowDisabled}
                slotProps={{
                  htmlInput: {
                    'aria-label': `${t.groupNameColumn} ${index + 1}`,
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
                disabled={rowDisabled || inUse}
                title={inUse ? t.groupInUseHint : undefined}
                onClick={remove}
              />
            </TableCell>
          </TableRow>
        );
      }}
    />
  );
}
