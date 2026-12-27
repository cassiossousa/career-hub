import { Stack } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import type { ProjectEntry } from '../../services/types/portfolio';
import type { Translation } from '../../types/i18n';
import { type BoundFieldSpec, BoundFields } from './EntryFields';
import { EntryList } from './EntryList';
import type { EntryUpdater } from './entryEditorShared';
import { fieldFixed, fieldFlexWide } from './entryEditorShared';
import { StringListEditor } from './StringListEditor';
import { StringListInputsEditor } from './StringListInputsEditor';

interface ProjectEditorProps {
  value: ProjectEntry[] | undefined;
  onChange: (entries: ProjectEntry[]) => void;
  disabled?: boolean | undefined;
  'data-agent-id'?: string | undefined;
}

type ProjectMessages = Translation['resumes']['projects'];

interface ProjectFieldsProps {
  entry: ProjectEntry;
  update: EntryUpdater<ProjectEntry>;
  disabled: boolean | undefined;
  t: ProjectMessages;
}

function ProjectTitleSummaryFields({
  entry,
  update,
  disabled,
  t,
}: ProjectFieldsProps) {
  const titleSpecs: BoundFieldSpec<ProjectEntry>[] = [
    { f: 'slug', l: t.slug, req: true, sx: fieldFixed },
    {
      f: 'title',
      l: t.title,
      req: true,
      sx: { flex: 1, minWidth: 200, flexBasis: { xs: '100%', sm: '0%' } },
    },
  ];
  const summarySpecs: BoundFieldSpec<ProjectEntry>[] = [
    { f: 'summary', l: t.summary, req: true, ml: true, rows: 2, fw: true },
  ];
  return (
    <>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
        <BoundFields
          entry={entry}
          update={update}
          specs={titleSpecs}
          disabled={disabled}
        />
      </Stack>
      <BoundFields
        entry={entry}
        update={update}
        specs={summarySpecs}
        disabled={disabled}
      />
    </>
  );
}

function ProjectUrlFields({ entry, update, disabled, t }: ProjectFieldsProps) {
  const urlSpecs: BoundFieldSpec<ProjectEntry>[] = [
    { f: 'repoUrl', l: t.repoUrl, nul: true, sx: fieldFlexWide },
    { f: 'demoUrl', l: t.demoUrl, nul: true, sx: fieldFlexWide },
  ];
  return (
    <Stack
      direction={{ xs: 'row', sm: 'column' }}
      sx={{ flexWrap: 'wrap', columnGap: 2, rowGap: 2 }}
    >
      <BoundFields
        entry={entry}
        update={update}
        specs={urlSpecs}
        disabled={disabled}
      />
    </Stack>
  );
}

function ProjectEntryFields(props: ProjectFieldsProps) {
  const { entry, update, disabled, t } = props;
  return (
    <>
      <ProjectTitleSummaryFields {...props} />
      <StringListInputsEditor
        label={t.highlights}
        items={entry.highlights}
        onChange={(highlights) => {
          update('highlights', highlights);
        }}
        addLabel={t.addHighlight}
        reorderLabel={t.reorderHighlight}
        disabled={disabled}
        data-agent-id="string-list-inputs-editor-highlights"
      />
      <ProjectUrlFields {...props} />
      <StringListEditor
        label={t.technologies}
        items={entry.technologies}
        onChange={(technologies) => {
          update('technologies', technologies);
        }}
        data-agent-id="string-list-editor-technologies"
      />
    </>
  );
}

export function ProjectEditor({
  value,
  onChange,
  disabled,
  'data-agent-id': agentId,
}: ProjectEditorProps) {
  const { messages } = useTranslation();
  const t = messages.resumes.projects;
  return (
    <EntryList<ProjectEntry>
      items={value}
      createItem={() => ({
        slug: '',
        title: '',
        summary: '',
        highlights: [],
        repoUrl: null,
        demoUrl: null,
        featured: false,
        technologies: [],
        topics: [],
        category: null,
        stars: null,
      })}
      onChange={onChange}
      addLabel={t.add}
      disabled={disabled}
      renderItem={(entry, update) => (
        <ProjectEntryFields
          entry={entry}
          update={update}
          disabled={disabled}
          t={t}
        />
      )}
      data-agent-id={agentId}
    />
  );
}
