import AddIcon from '@mui/icons-material/Add';
import {
  Autocomplete,
  Chip,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { type KeyboardEvent as ReactKeyboardEvent, useState } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { canonicalSkillName, skillNameKey } from '../../services/skillRows';

export interface StringListEditorProps {
  label: string;
  items: string[] | undefined;
  onChange: (items: string[]) => void;
  /** Catalog names offered as autocomplete options; committed values are
   * canonicalized to the matching catalog spelling. */
  suggestions?: readonly string[] | undefined;
  /** When true and suggestions are provided, entries that match no catalog
   * name are dropped instead of committed as free text. */
  restrictToSuggestions?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

function canonicalizeListItems(
  source: string,
  suggestions: readonly string[] | undefined,
): string[] {
  return source
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map((item) =>
      suggestions === undefined ? item : canonicalSkillName(item, suggestions),
    );
}

function filterToSuggestions(
  parsed: string[],
  suggestions: readonly string[] | undefined,
  restrict: boolean | undefined,
): string[] {
  if (restrict !== true || suggestions === undefined) return parsed;
  return parsed.filter((item) =>
    suggestions.some((name) => skillNameKey(name) === skillNameKey(item)),
  );
}

interface StringListChipsProps {
  items: string[] | undefined;
  onRemove: (index: number) => void;
}

function StringListChips({ items, onRemove }: StringListChipsProps) {
  const list = items ?? [];
  if (list.length === 0) return null;
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
      {list.map((item, index) => (
        <Chip
          key={item}
          label={item}
          size="small"
          onDelete={() => {
            onRemove(index);
          }}
        />
      ))}
    </Stack>
  );
}

interface DraftKeyDownProps {
  onCommitDraft: () => void;
}

function draftKeyDown({ onCommitDraft }: DraftKeyDownProps) {
  return (e: ReactKeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    onCommitDraft();
  };
}

interface DraftInputProps {
  suggestions: readonly string[] | undefined;
  options: string[];
  draft: string;
  addLabel: string;
  onDraftChange: (value: string) => void;
  onCommitDraft: () => void;
  onPick: (value: string) => void;
}

function DraftInput({
  suggestions,
  options,
  draft,
  addLabel,
  onDraftChange,
  onCommitDraft,
  onPick,
}: DraftInputProps) {
  const handleKeyDown = draftKeyDown({ onCommitDraft });
  if (suggestions === undefined) {
    return (
      <TextField
        size="small"
        label={addLabel}
        value={draft}
        onChange={(e) => {
          onDraftChange(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        sx={{ flex: 1 }}
        data-agent-id="text-field-add-label"
      />
    );
  }
  return (
    <DraftAutocompleteBranch
      options={options}
      draft={draft}
      addLabel={addLabel}
      onDraftChange={onDraftChange}
      onPick={onPick}
      onCommitDraft={onCommitDraft}
    />
  );
}

function DraftAutocompleteBranch({
  options,
  draft,
  addLabel,
  onDraftChange,
  onPick,
  onCommitDraft,
}: Omit<DraftInputProps, 'suggestions'>) {
  const handleKeyDown = draftKeyDown({ onCommitDraft });
  return (
    <Autocomplete
      freeSolo
      size="small"
      options={options}
      inputValue={draft}
      onInputChange={(_event, value, reason) => {
        if (reason === 'input' || reason === 'clear') onDraftChange(value);
      }}
      onChange={(_event, value) => {
        onPick(value ?? '');
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={addLabel}
          onKeyDown={handleKeyDown}
          data-agent-id="text-field-add-label-2"
        />
      )}
      sx={{ flex: 1 }}
      data-agent-id="autocomplete"
    />
  );
}

interface StringListAddControlsProps {
  suggestions: readonly string[] | undefined;
  options: string[];
  draft: string;
  onDraftChange: (value: string) => void;
  onCommitDraft: () => void;
  onPick: (value: string) => void;
}

function StringListAddControls({
  suggestions,
  options,
  draft,
  onDraftChange,
  onCommitDraft,
  onPick,
}: StringListAddControlsProps) {
  const { messages } = useTranslation();
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <DraftInput
        suggestions={suggestions}
        options={options}
        draft={draft}
        addLabel={messages.resumes.addItem}
        onDraftChange={onDraftChange}
        onCommitDraft={onCommitDraft}
        onPick={onPick}
      />
      <IconButton
        aria-label={messages.common.add}
        onClick={onCommitDraft}
        disabled={draft.trim().length === 0}
        size="small"
        data-agent-id="icon-button-add"
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

function useStringListCommit(
  items: string[] | undefined,
  onChange: (items: string[]) => void,
  suggestions: readonly string[] | undefined,
  restrictToSuggestions: boolean | undefined,
) {
  const [draft, setDraft] = useState('');
  const commit = (source: string) => {
    const parsed = canonicalizeListItems(source, suggestions);
    const allowed = filterToSuggestions(
      parsed,
      suggestions,
      restrictToSuggestions,
    );
    if (allowed.length === 0) return;
    onChange([...new Set([...(items ?? []), ...allowed])]);
    setDraft('');
  };
  return { draft, setDraft, commit };
}

export function StringListEditor({
  label,
  items,
  onChange,
  suggestions,
  restrictToSuggestions,
  'data-agent-id': agentId,
}: StringListEditorProps) {
  const { draft, setDraft, commit } = useStringListCommit(
    items,
    onChange,
    suggestions,
    restrictToSuggestions,
  );
  const existingKeys = new Set((items ?? []).map(skillNameKey));
  const options =
    suggestions?.filter((name) => !existingKeys.has(skillNameKey(name))) ?? [];

  return (
    <Stack spacing={1} data-agent-id={agentId}>
      <Typography variant="subtitle2">{label}</Typography>
      <StringListChips
        items={items}
        onRemove={(index) => {
          onChange((items ?? []).filter((_, i) => i !== index));
        }}
      />
      <StringListAddControls
        suggestions={suggestions}
        options={options}
        draft={draft}
        onDraftChange={setDraft}
        onCommitDraft={() => {
          commit(draft);
        }}
        onPick={commit}
      />
    </Stack>
  );
}
