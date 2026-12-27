import { Stack } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { CertificationEntry } from '../../services/types/resume';
import type { Translation } from '../../types/i18n';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import { EntryList } from './EntryList';
import type { EntryUpdater } from './entryEditorShared';
import { fieldFlex } from './entryEditorShared';

// Narrower than fieldFixed so the year input doesn't stretch on desktop.
const yearFieldSx = {
  minWidth: 120,
  flexBasis: { xs: '100%', sm: 'auto' },
} as const;

interface CertificationEditorProps {
  value: CertificationEntry[] | undefined;
  onChange: (entries: CertificationEntry[]) => void;
  disabled?: boolean | undefined;
}

type CertificationMessages = Translation['resumes']['certifications'];

interface CertificationEntryFieldsProps {
  entry: CertificationEntry;
  update: EntryUpdater<CertificationEntry>;
  disabled: boolean | undefined;
  t: CertificationMessages;
}

function CertificationEntryFields({
  entry,
  update,
  disabled,
  t,
}: CertificationEntryFieldsProps) {
  const nameSpecs: BoundFieldSpec<CertificationEntry>[] = [
    { f: 'name', l: t.name, req: true, fw: true },
  ];
  const rowSpecs: BoundFieldSpec<CertificationEntry>[] = [
    { f: 'issuer', l: t.issuer, nul: true, sx: fieldFlex },
    { f: 'url', l: t.url, nul: true, sx: fieldFlex },
  ];
  const yearSpecs: BoundFieldSpec<CertificationEntry>[] = [
    { f: 'year', l: t.year, num: true, sx: yearFieldSx },
  ];
  return (
    <>
      <BoundFields
        disabled={disabled}
        specs={nameSpecs}
        update={update}
        entry={entry}
      />
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <BoundFields
          entry={entry}
          update={update}
          specs={rowSpecs}
          disabled={disabled}
        />
        <BoundFields
          specs={yearSpecs}
          update={update}
          entry={entry}
          disabled={disabled}
        />
      </Stack>
    </>
  );
}

export function CertificationEditor({
  value,
  onChange,
  disabled,
}: CertificationEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.certifications;

  return (
    <EntryList<CertificationEntry>
      items={value}
      createItem={() => ({ name: '', issuer: null, url: null, year: null })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <CertificationEntryFields
          entry={entry}
          update={update}
          disabled={disabled}
          t={t}
        />
      )}
      data-agent-id="entry-list"
    />
  );
}
