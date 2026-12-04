import { Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { skillNameKey } from '../../services/skillRows';
import {
  canonicalizeListItems,
  filterToSuggestions,
  StringListAddControls,
  StringListChips,
  type StringListEditorProps,
} from './StringListEditorParts';

export function StringListEditor({
  label,
  items,
  onChange,
  suggestions,
  restrictToSuggestions,
  'data-agent-id': agentId,
}: StringListEditorProps) {
  const [draft, setDraft] = useState('');

  const commit = (source: string) => {
    const parsed = canonicalizeListItems(source, suggestions);
    const allowed = filterToSuggestions(
      parsed,
      suggestions,
      restrictToSuggestions,
    );
    if (allowed.length === 0) return;
    const merged = [...(items ?? []), ...allowed];
    onChange([...new Set(merged)]);
    setDraft('');
  };

  const remove = (index: number) => {
    onChange((items ?? []).filter((_, i) => i !== index));
  };

  const existingKeys = new Set((items ?? []).map(skillNameKey));
  const options =
    suggestions?.filter((name) => !existingKeys.has(skillNameKey(name))) ?? [];

  const commitDraft = () => {
    commit(draft);
  };

  return (
    <Stack spacing={1} data-agent-id={agentId}>
      <Typography variant="subtitle2">{label}</Typography>
      <StringListChips items={items} onRemove={remove} />
      <StringListAddControls
        suggestions={suggestions}
        options={options}
        draft={draft}
        onDraftChange={setDraft}
        onCommitDraft={commitDraft}
        onPick={commit}
      />
    </Stack>
  );
}
