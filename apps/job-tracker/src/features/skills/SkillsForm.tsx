import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
import {
  SKILLS_QUERY_KEY,
  useCreateSkill,
  useDeleteSkill,
  useUpdateSkill,
} from '../../services/api/skills';
import {
  diffSkillRows,
  findDuplicateSkillName,
  type SkillChanges,
  type SkillRowDraft,
  toRowDrafts,
} from '../../services/skillRows';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
  SkillListPage,
} from '../../services/types/skills';
import {
  type RowsDocumentForm,
  type RowsSubmitArgs,
  useRowsDocumentForm,
} from './documentForm';
import { SkillsTable } from './SkillsTable';
import {
  applyFreshRows,
  beginSubmit,
  runSkillSave,
  savedIfUnchanged,
} from './saveFlow';

// Batch saves invalidate the skills query once, after every mutation settles.
const DEFER_INVALIDATION = { onSuccess: () => undefined } as const;

interface SkillsFormProps {
  skills: Skill[];
  groups: SkillGroupDefinition[];
  groupLabels: SkillGroupLabels[];
}

interface SkillsDoc {
  rows: SkillRowDraft[];
}

function skillRowsError(
  rows: readonly SkillRowDraft[],
  skills: ReturnType<typeof useTranslation>['messages']['skills'],
): string | null {
  if (rows.some((row) => row.id !== null && row.name.trim() === '')) {
    return skills.nameRequired;
  }
  if (findDuplicateSkillName(rows) !== null) return skills.duplicateName;
  return null;
}

async function applySkillChanges(
  changes: SkillChanges,
  mutations: {
    remove: (id: number) => Promise<unknown>;
    update: (value: SkillChanges['updates'][number]) => Promise<unknown>;
    create: (value: SkillChanges['creates'][number]) => Promise<unknown>;
  },
): Promise<void> {
  for (const id of changes.deletes) await mutations.remove(id);
  for (const update of changes.updates) await mutations.update(update);
  for (const create of changes.creates) await mutations.create(create);
}

function invalidateSkillsQuery(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: SKILLS_QUERY_KEY });
}

function resyncSkills(
  queryClient: QueryClient,
  form: RowsDocumentForm<SkillsDoc>,
): void {
  const fresh = queryClient.getQueryData<SkillListPage>(SKILLS_QUERY_KEY);
  applyFreshRows({
    fresh:
      fresh === undefined ? undefined : { rows: toRowDrafts(fresh.skills) },
    fallback: form.doc,
    setDoc: form.setDoc,
    setBaseline: form.setBaseline,
  });
}

type SkillsSubmitArgs = RowsSubmitArgs<SkillsDoc, Skill>;

function useSkillsSubmit({
  items,
  form,
  savedText,
  skillsMessages,
}: SkillsSubmitArgs) {
  const queryClient = useQueryClient();
  const { mutateAsync: createSkill } = useCreateSkill(DEFER_INVALIDATION);
  const { mutateAsync: updateSkill } = useUpdateSkill(DEFER_INVALIDATION);
  const { mutateAsync: deleteSkill } = useDeleteSkill(DEFER_INVALIDATION);

  return (event: React.FormEvent) => {
    beginSubmit(event, form.setFeedback);
    const error = skillRowsError(form.doc.rows, skillsMessages);
    if (error !== null) {
      form.setFeedback({ type: 'error', text: error });
      return;
    }
    const changes = diffSkillRows(items, form.doc.rows);
    if (savedIfUnchanged(changes, form.setFeedback, savedText)) return;
    void runSkillSave(
      { setIsSaving: form.setIsSaving, setFeedback: form.setFeedback },
      () => invalidateSkillsQuery(queryClient),
      () =>
        applySkillChanges(changes, {
          remove: (id) => deleteSkill(id),
          update: (value) => updateSkill(value),
          create: (value) => createSkill(value),
        }),
      {
        successText: savedText,
        onSaved: () => {
          resyncSkills(queryClient, form);
        },
      },
    );
  };
}

export function SkillsForm({ skills, groups, groupLabels }: SkillsFormProps) {
  const { messages } = useTranslation();
  const form = useRowsDocumentForm(toRowDrafts(skills));
  const { doc, feedback, blocker, bind, dirty, isSaving } = form;
  const handleSubmit = useSkillsSubmit({
    items: skills,
    form,
    savedText: messages.common.saved,
    skillsMessages: messages.skills,
  });

  return (
    <EditorForm
      title={messages.skills.title}
      saveLabel={messages.skills.save}
      feedback={feedback}
      dirty={dirty}
      isSaving={isSaving}
      blocker={blocker}
      onSubmit={handleSubmit}
      data-agent-id="editor-form-title"
    >
      <SkillsTable
        rows={doc.rows}
        onChange={bind('rows')}
        groups={groups}
        groupLabels={groupLabels}
        disabled={isSaving}
        data-agent-id="skills-table"
      />
    </EditorForm>
  );
}
