import { EmptyState } from '@career-hub/ui/components';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { Button, IconButton, Stack, Typography } from '@mui/material';
import { type ReactNode, useState } from 'react';
import type { QueryLike } from '../../components/AsyncStatus/QueryStatus';
import { PanelGate } from './HubUi';

/** Bordered card used for interviews, contacts, and offers rows. */
export function ItemCard({ children }: { children: ReactNode }) {
  return (
    <Stack
      spacing={0.5}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}
    >
      {children}
    </Stack>
  );
}

/** Title row for item cards; trailing content (chips, delete) goes in children. */
export function ItemHeader({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <Typography
        variant="subtitle2"
        sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
      >
        {title}
      </Typography>
      {children}
    </Stack>
  );
}

interface ItemDeleteButtonProps {
  label: string;
  pending: boolean;
  onClick: () => void;
  'data-agent-id'?: string | undefined;
}

export function ItemDeleteButton({
  label,
  pending,
  onClick,
  'data-agent-id': agentId,
}: ItemDeleteButtonProps) {
  return (
    <IconButton
      size="small"
      aria-label={label}
      sx={{ marginInlineStart: 'auto' }}
      disabled={pending}
      onClick={onClick}
      data-agent-id={agentId}
    >
      <DeleteOutlinedIcon fontSize="small" />
    </IconButton>
  );
}

/** Secondary metadata line joined with `|`. */
export function joinedMeta(parts: (string | null | undefined)[]): string {
  return parts
    .filter(
      (part): part is string =>
        part !== null && part !== undefined && part !== '',
    )
    .join(' | ');
}

export function MetaText({ text }: { text: string }) {
  return (
    <Typography variant="body2" color="text.secondary">
      {text}
    </Typography>
  );
}

/**
 * Outlined button that reveals a create form.
 * @internal Hub-panel variant (outlined, no icon); EntryControls.AddItemButton is the text+icon variant.
 */
export function AddItemButton({
  label,
  onClick,
  'data-agent-id': agentId,
}: {
  label: string;
  onClick: () => void;
  'data-agent-id'?: string | undefined;
}) {
  return (
    <Button
      variant="outlined"
      size="small"
      sx={{ alignSelf: 'flex-start' }}
      onClick={onClick}
      data-agent-id={agentId}
    >
      {label}
    </Button>
  );
}

interface HubItemSectionProps {
  isEmpty: boolean;
  emptyText: string;
  addLabel: string;
  showForm: boolean;
  onShowForm: () => void;
  form: ReactNode;
  children: ReactNode;
}

/** Item list shell shared by hub CRUD panels: empty state, rows, add/form toggle. */
export function HubItemSection({
  isEmpty,
  emptyText,
  addLabel,
  showForm,
  onShowForm,
  form,
  children,
}: HubItemSectionProps) {
  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      {isEmpty && !showForm && <EmptyState title={emptyText} />}
      {children}
      {showForm ? (
        form
      ) : (
        <AddItemButton
          label={addLabel}
          onClick={onShowForm}
          data-agent-id="add-item-button-add-label"
        />
      )}
    </Stack>
  );
}

interface HubCrudSectionProps<TItem, TPage> {
  query: QueryLike<TPage>;
  subject?: string | undefined;
  selectItems: (page: TPage) => readonly TItem[];
  emptyText: string;
  addLabel: string;
  renderForm: (onDone: () => void) => ReactNode;
  renderRow: (item: TItem) => ReactNode;
}

/** Query-gated CRUD panel shell: loading/error gate, item rows, add/form toggle. */
export function HubCrudSection<TItem, TPage>({
  query,
  subject,
  selectItems,
  emptyText,
  addLabel,
  renderForm,
  renderRow,
}: HubCrudSectionProps<TItem, TPage>) {
  const [showForm, setShowForm] = useState(false);
  return (
    <PanelGate query={query} subject={subject}>
      {(page) => {
        const items = selectItems(page);
        return (
          <HubItemSection
            isEmpty={items.length === 0}
            emptyText={emptyText}
            addLabel={addLabel}
            showForm={showForm}
            onShowForm={() => {
              setShowForm(true);
            }}
            form={renderForm(() => {
              setShowForm(false);
            })}
          >
            {items.map(renderRow)}
          </HubItemSection>
        );
      }}
    </PanelGate>
  );
}
