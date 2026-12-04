import { Stack } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { LanguageEntry } from '../../services/types/resume';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import { EntryList } from './EntryList';
import { fieldFlex } from './entryEditorShared';

interface LanguageEditorProps {
  value: LanguageEntry[] | undefined;
  onChange: (entries: LanguageEntry[]) => void;
  disabled?: boolean | undefined;
}

export function LanguageEditor({
  value,
  onChange,
  disabled,
}: LanguageEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.languages;
  const rowSpecs: BoundFieldSpec<LanguageEntry>[] = [
    { f: 'name', l: t.name, req: true, sx: fieldFlex },
    { f: 'proficiency', l: t.proficiency, nul: true, sx: fieldFlex },
  ];

  return (
    <EntryList<LanguageEntry>
      items={value}
      createItem={() => ({ name: '', proficiency: null })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
          <BoundFields
            entry={entry}
            update={update}
            specs={rowSpecs}
            disabled={disabled}
          />
        </Stack>
      )}
      data-agent-id="entry-list"
    />
  );
}
