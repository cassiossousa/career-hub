import { Box, Stack } from '@mui/material';
import type { ReactNode } from 'react';
import { AddItemButton } from './EntryControls';
import { EntryRow } from './EntryFields';
import type { EntryUpdater, ListScalar } from './entryEditorShared';
import { useListKeys } from './entryEditorShared';

interface EntryListProps<T> {
  items: T[] | undefined;
  createItem: () => T;
  onChange: (items: T[]) => void;
  renderItem: (
    item: T,
    update: EntryUpdater<T>,
    updateMany: (patch: Partial<T>) => void,
  ) => ReactNode;
  addLabel: string;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

interface UpdateEntryAtArgs<T extends object> {
  list: T[];
  onChange: (items: T[]) => void;
  index: number;
  key: keyof T & string;
  value: T[keyof T] | ListScalar;
}

function updateEntryAt<T extends object>({
  list,
  onChange,
  index,
  key,
  value,
}: UpdateEntryAtArgs<T>) {
  onChange(
    list.map((item, i) =>
      i === index ? Object.assign({}, item, { [key]: value }) : item,
    ),
  );
}

function updateEntryManyAt<T extends object>(
  list: T[],
  onChange: (items: T[]) => void,
  index: number,
  patch: Partial<T>,
) {
  onChange(
    list.map((item, i) =>
      i === index ? Object.assign({}, item, patch) : item,
    ),
  );
}

function removeEntryAt<T extends object>(
  list: T[],
  onChange: (items: T[]) => void,
  index: number,
) {
  onChange(list.filter((_, i) => i !== index));
}

interface EntryListItemProps<T extends object> {
  item: T;
  index: number;
  agentId: string | undefined;
  disabled: boolean | undefined;
  renderItem: EntryListProps<T>['renderItem'];
  onUpdate: (key: keyof T & string, value: T[keyof T] | ListScalar) => void;
  onUpdateMany: (patch: Partial<T>) => void;
  onRemove: () => void;
}

function EntryListItem<T extends object>({
  item,
  index,
  agentId,
  disabled,
  renderItem,
  onUpdate,
  onUpdateMany,
  onRemove,
}: EntryListItemProps<T>) {
  return (
    <Box
      sx={{
        p: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Stack spacing={1.5}>
        <EntryRow
          disabled={disabled}
          onRemove={onRemove}
          data-agent-id={
            agentId === undefined ? undefined : `${agentId}-remove-${index}`
          }
        />
        {renderItem(item, onUpdate, onUpdateMany)}
      </Stack>
    </Box>
  );
}

export function EntryList<T extends object>({
  items,
  createItem,
  onChange,
  renderItem,
  addLabel,
  disabled,
  'data-agent-id': agentId,
}: EntryListProps<T>) {
  const list = items ?? [];
  const keys = useListKeys(list.length);

  return (
    <Stack spacing={2} data-agent-id={agentId}>
      {list.map((item, index) => (
        <EntryListItem
          key={keys[index]}
          item={item}
          index={index}
          agentId={agentId}
          disabled={disabled}
          renderItem={renderItem}
          onUpdate={(key, value) => {
            updateEntryAt({ list, onChange, index, key, value });
          }}
          onUpdateMany={(patch) => {
            updateEntryManyAt(list, onChange, index, patch);
          }}
          onRemove={() => {
            removeEntryAt(list, onChange, index);
          }}
        />
      ))}
      <AddItemButton
        label={addLabel}
        onClick={() => {
          onChange([...list, createItem()]);
        }}
        data-agent-id={agentId === undefined ? undefined : `${agentId}-add`}
      />
    </Stack>
  );
}
