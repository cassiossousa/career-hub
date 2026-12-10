import { Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { canonicalSkillName, skillNameKey } from '../../services/skillRows';
import {
  StringListAddControls,
  StringListChips,
} from './StringListEditorParts';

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

function textToStringList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function canonicalizeListItems(
  source: string,
  suggestions: readonly string[] | undefined,
): string[] {
  return textToStringList(source).map((item) =>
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
