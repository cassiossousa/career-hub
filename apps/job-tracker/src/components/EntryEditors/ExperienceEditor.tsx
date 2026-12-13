import { Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type {
  ExperienceBullet,
  ExperienceEntry,
} from '../../services/types/portfolio';
import type { Translation } from '../../types/i18n';
import { DateRangeFields } from './EntryControls';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import { EntryList } from './EntryList';
import {
  type EntryUpdater,
  fieldFlex,
  useSkillCatalog,
} from './entryEditorShared';
import { StringListEditor } from './StringListEditor';

type ExperienceMessages = Translation['resumes']['experience'];

interface ExperienceScheduleProps {
  entry: ExperienceEntry;
  update: EntryUpdater<ExperienceEntry>;
  updateMany: (patch: Partial<ExperienceEntry>) => void;
  disabled: boolean | undefined;
  t: ExperienceMessages;
}

interface PresentCheckboxProps {
  entry: ExperienceEntry;
  disabled: boolean | undefined;
  label: string;
  updateMany: (patch: Partial<ExperienceEntry>) => void;
}

function PresentCheckbox({
  entry,
  disabled,
  label,
  updateMany,
}: PresentCheckboxProps) {
  return (
    <FormControlLabel
      control={
        <Checkbox
          size="small"
          checked={entry.present === true}
          disabled={disabled}
          onChange={(e) => {
            updateMany(
              e.target.checked
                ? { present: true, end: null }
                : { present: false },
            );
          }}
          data-agent-id="checkbox"
        />
      }
      label={label}
    />
  );
}

function ExperienceSchedule({
  entry,
  update,
  updateMany,
  disabled,
  t,
}: ExperienceScheduleProps) {
  const locationSpecs: BoundFieldSpec<ExperienceEntry>[] = [
    { f: 'location', l: t.location, nul: true, sx: fieldFlex },
  ];
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
      <BoundFields
        specs={locationSpecs}
        entry={entry}
        update={update}
        disabled={disabled}
      />
      <DateRangeFields
        start={entry.start}
        end={entry.end}
        labels={{ start: t.start, end: t.end }}
        startPlaceholder="YYYY-MM"
        endPlaceholder="YYYY-MM"
        startRequired
        endDisabled={entry.present === true}
        disabled={disabled}
        onStart={(v) => {
          update('start', v ?? '');
        }}
        onEnd={(v) => {
          update('end', v);
        }}
      />
      <PresentCheckbox
        entry={entry}
        disabled={disabled}
        label={t.present}
        updateMany={updateMany}
      />
    </Stack>
  );
}

interface ExperienceBulletFieldsProps {
  bullet: ExperienceBullet;
  updateBullet: EntryUpdater<ExperienceBullet>;
  disabled: boolean | undefined;
  t: ExperienceMessages;
  catalogNames: readonly string[];
  catalogReady: boolean;
}

function ExperienceBulletFields({
  bullet,
  updateBullet,
  disabled,
  t,
  catalogNames,
  catalogReady,
}: ExperienceBulletFieldsProps) {
  return (
    <>
      <BoundFields
        entry={bullet}
        update={updateBullet}
        specs={[{ f: 'text', l: t.bulletText, req: true, fw: true }]}
        disabled={disabled}
      />
      <StringListEditor
        label={t.skills}
        items={bullet.skills}
        onChange={(skills) => {
          updateBullet('skills', skills);
        }}
        suggestions={catalogNames}
        restrictToSuggestions={catalogReady}
        data-agent-id="string-list-editor-skills"
      />
    </>
  );
}

interface ExperienceBulletsProps {
  bullets: ExperienceBullet[] | undefined;
  onBulletsChange: (bullets: ExperienceBullet[]) => void;
  disabled: boolean | undefined;
  t: ExperienceMessages;
  catalogNames: readonly string[];
  catalogReady: boolean;
}

function ExperienceBullets({
  bullets,
  onBulletsChange,
  disabled,
  t,
  catalogNames,
  catalogReady,
}: ExperienceBulletsProps) {
  return (
    <>
      <Typography variant="subtitle2">{t.bullets}</Typography>
      <EntryList<ExperienceBullet>
        items={bullets}
        createItem={() => ({ text: '', skills: [] })}
        onChange={onBulletsChange}
        addLabel={t.addBullet}
        disabled={disabled}
        renderItem={(bullet, updateBullet) => (
          <ExperienceBulletFields
            bullet={bullet}
            updateBullet={updateBullet}
            disabled={disabled}
            t={t}
            catalogNames={catalogNames}
            catalogReady={catalogReady}
          />
        )}
        data-agent-id="entry-list"
      />
    </>
  );
}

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
      data-agent-id={agentId}
    />
  );
}
