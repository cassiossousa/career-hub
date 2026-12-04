import { useTranslation } from '../../i18n/Provider';
import type { ExperienceEntry } from '../../services/types/portfolio';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import { EntryList } from './EntryList';
import {
  ExperienceBullets,
  type ExperienceMessages,
  ExperienceSchedule,
} from './ExperienceParts';
import type { EntryUpdater } from './entryEditorShared';
import { useSkillCatalog } from './entryEditorShared';

interface ExperienceEditorProps {
  value: ExperienceEntry[] | undefined;
  onChange: (entries: ExperienceEntry[]) => void;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

interface ExperienceEntryFieldsProps {
  entry: ExperienceEntry;
  update: EntryUpdater<ExperienceEntry>;
  updateMany: (patch: Partial<ExperienceEntry>) => void;
  disabled: boolean | undefined;
  t: ExperienceMessages;
  catalogNames: readonly string[];
  catalogReady: boolean;
}

function ExperienceEntryFields({
  entry,
  update,
  updateMany,
  disabled,
  t,
  catalogNames,
  catalogReady,
}: ExperienceEntryFieldsProps) {
  const primarySpecs: BoundFieldSpec<ExperienceEntry>[] = [
    { f: 'company', l: t.company, req: true, fw: true },
    { f: 'role', l: t.role, req: true, fw: true },
  ];
  return (
    <>
      <BoundFields
        entry={entry}
        update={update}
        specs={primarySpecs}
        disabled={disabled}
      />
      <ExperienceSchedule
        entry={entry}
        update={update}
        updateMany={updateMany}
        disabled={disabled}
        t={t}
      />
      <ExperienceBullets
        bullets={entry.bullets}
        onBulletsChange={(bullets) => {
          update('bullets', bullets);
        }}
        disabled={disabled}
        t={t}
        catalogNames={catalogNames}
        catalogReady={catalogReady}
      />
    </>
  );
}

export function ExperienceEditor({
  value,
  onChange,
  disabled,
  'data-agent-id': agentId,
}: ExperienceEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.experience;
  const { skillNames: catalogNames, catalogReady } = useSkillCatalog();

  return (
    <EntryList<ExperienceEntry>
      items={value}
      createItem={() => ({
        company: '',
        role: '',
        location: null,
        start: '',
        end: null,
        present: false,
        bullets: [],
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update, updateMany) => (
        <ExperienceEntryFields
          entry={entry}
          update={update}
          updateMany={updateMany}
          disabled={disabled}
          t={t}
          catalogNames={catalogNames}
          catalogReady={catalogReady}
        />
      )}
      data-agent-id={agentId ?? 'entry-list'}
    />
  );
}
