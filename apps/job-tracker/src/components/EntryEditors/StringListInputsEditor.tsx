import { Stack, TextField, Typography } from '@mui/material';
import { AddItemButton } from './EntryControls';
import {
  ReorderableRow,
  ReorderableRows,
  type ReorderControls,
  useReorderControls,
} from './EntryReorder';
import {
  moveItemAt,
  removeItemAt,
  setItemAt,
  useListKeys,
} from './entryEditorShared';

interface StringListInputsEditorProps {
  label: string;
  items: string[] | undefined;
  onChange: (items: string[]) => void;
  addLabel: string;
  reorderLabel: string;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

interface StringListItemRowProps {
  item: string;
  index: number;
  label: string;
  disabled: boolean | undefined;
  controls: ReorderControls;
  onRemove: () => void;
  onItemChange: (value: string) => void;
}

function StringListItemRow({
  item,
  index,
  label,
  disabled,
  controls,
  onRemove,
  onItemChange,
}: StringListItemRowProps) {
  return (
    <ReorderableRow
      index={index}
      controls={controls}
      disabled={disabled}
      onRemove={onRemove}
    >
      <TextField
        size="small"
        fullWidth
        placeholder={label}
        value={item}
        disabled={disabled}
        onChange={(e) => {
          onItemChange(e.target.value);
        }}
        slotProps={{
          htmlInput: { 'aria-label': `${label} ${index + 1}` },
        }}
        data-agent-id={`text-field-${index}`}
      />
    </ReorderableRow>
  );
}

interface StringListRowsProps {
  list: string[];
  label: string;
  disabled: boolean | undefined;
  keys: readonly string[];
  controls: ReorderControls;
  onRemove: (index: number) => void;
  onItemChange: (index: number, value: string) => void;
}

function StringListRows({
  list,
  label,
  disabled,
  keys,
  controls,
  onRemove,
  onItemChange,
}: StringListRowsProps) {
  return (
    <ReorderableRows
      items={list}
      keys={keys}
      renderItem={(item, index) => (
        <StringListItemRow
          item={item}
          index={index}
          label={label}
          disabled={disabled}
          controls={controls}
          onRemove={() => {
            onRemove(index);
          }}
          onItemChange={(value) => {
            onItemChange(index, value);
          }}
        />
      )}
    />
  );
}

function useStringListReorder(
  list: string[],
  onChange: (items: string[]) => void,
  reorderLabel: string,
  disabled: boolean | undefined,
) {
  const moveItem = (from: number, to: number) => {
    const next = moveItemAt(list, from, to);
    if (next !== null) onChange(next);
  };
  return useReorderControls(list.length, moveItem, reorderLabel, disabled);
}

export function StringListInputsEditor({
  label,
  items,
  onChange,
  addLabel,
  reorderLabel,
  disabled,
  'data-agent-id': agentId,
}: StringListInputsEditorProps) {
  const list = items ?? [];
  const keys = useListKeys(list.length);
  const reorder = useStringListReorder(list, onChange, reorderLabel, disabled);

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">{label}</Typography>
      <StringListRows
        list={list}
        label={label}
        disabled={disabled}
        keys={keys}
        controls={reorder}
        onRemove={(index) => {
          onChange(removeItemAt(list, index));
        }}
        onItemChange={(index, value) => {
          onChange(setItemAt(list, index, value));
        }}
      />
      <AddItemButton
        label={addLabel}
        disabled={disabled}
        onClick={() => {
          onChange([...list, '']);
        }}
        data-agent-id={agentId}
      />
    </Stack>
  );
}
