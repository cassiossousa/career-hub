import { Stack, TextField, Typography } from '@mui/material';
import { AddItemButton } from './EntryControls';
import {
  ReorderableRow,
  type ReorderControls,
  useReorderControls,
} from './EntryReorder';
import { useListKeys } from './entryEditorShared';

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
    <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {list.map((item, index) => (
        <StringListItemRow
          key={keys[index]}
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
      ))}
    </Stack>
  );
}

function moveListItem<T>(list: T[], from: number, to: number): T[] | null {
  const item = list[from];
  if (item === undefined || from === to) return null;
  const next = [...list];
  next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function useStringListReorder(
  list: string[],
  onChange: (items: string[]) => void,
  reorderLabel: string,
  disabled: boolean | undefined,
) {
  const moveItem = (from: number, to: number) => {
    const next = moveListItem(list, from, to);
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
          onChange(list.filter((_, i) => i !== index));
        }}
        onItemChange={(index, value) => {
          onChange(list.map((entry, i) => (i === index ? value : entry)));
        }}
      />
      <AddItemButton
        label={addLabel}
        disabled={disabled}
        onClick={() => {
          onChange([...list, '']);
        }}
        data-agent-id={agentId ?? 'add-item-button-add-label'}
      />
    </Stack>
  );
}
