import { useTranslation } from '../../i18n/Provider';
import type { EducationEntry } from '../../services/types/resume';
import type { Translation } from '../../types/i18n';
import { DateRangeFields } from './EntryControls';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import { EntryList } from './EntryList';
import type { EntryUpdater } from './entryEditorShared';

interface EducationEditorProps {
  value: EducationEntry[] | undefined;
  onChange: (entries: EducationEntry[]) => void;
  disabled?: boolean | undefined;
}

type EducationMessages = Translation['resumes']['education'];

interface EducationEntryFieldsProps {
  entry: EducationEntry;
  update: EntryUpdater<EducationEntry>;
  disabled: boolean | undefined;
  t: EducationMessages;
}

interface EducationDatesProps {
  entry: EducationEntry;
  update: EntryUpdater<EducationEntry>;
  disabled: boolean | undefined;
  t: EducationMessages;
}

function EducationDates({ entry, update, disabled, t }: EducationDatesProps) {
  return (
    <DateRangeFields
      start={entry.start}
      end={entry.end}
      labels={{ start: t.start, end: t.end }}
      startPlaceholder="YYYY-MM"
      endPlaceholder="YYYY-MM"
      startNullable
      endNullable
      disabled={disabled}
      onStart={(v) => {
        update('start', v);
      }}
      onEnd={(v) => {
        update('end', v);
      }}
    />
  );
}

function EducationEntryFields({
  entry,
  update,
  disabled,
  t,
}: EducationEntryFieldsProps) {
  const primarySpecs: BoundFieldSpec<EducationEntry>[] = [
    { f: 'institution', l: t.institution, req: true, fw: true },
    { f: 'degree', l: t.degree, req: true, fw: true },
    { f: 'fieldOfStudy', l: t.fieldOfStudy, nul: true, fw: true },
  ];
  const detailsSpecs: BoundFieldSpec<EducationEntry>[] = [
    { f: 'details', l: t.details, nul: true, ml: true, rows: 2, fw: true },
  ];
  return (
    <>
      <BoundFields
        specs={primarySpecs}
        disabled={disabled}
        entry={entry}
        update={update}
      />
      <EducationDates entry={entry} update={update} disabled={disabled} t={t} />
      <BoundFields
        entry={entry}
        update={update}
        specs={detailsSpecs}
        disabled={disabled}
      />
    </>
  );
}

export function EducationEditor({
  value,
  onChange,
  disabled,
}: EducationEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.education;

  return (
    <EntryList<EducationEntry>
      items={value}
      createItem={() => ({
        institution: '',
        degree: '',
        fieldOfStudy: null,
        start: null,
        end: null,
        details: null,
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <EducationEntryFields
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
