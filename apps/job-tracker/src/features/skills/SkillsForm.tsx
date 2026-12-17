import type { QueryClient } from '@tanstack/react-query';
import { applyFreshRows } from '../../app/saveFlow';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
import { DEFER_INVALIDATION } from '../../services/api/apiFetch';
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
  useRowsSaveSubmit,
} from './documentForm';
import { SkillsTable } from './SkillsTable';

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

type SkillMutationFns = {
  createSkill: ReturnType<typeof useCreateSkill>['mutateAsync'];
  updateSkill: ReturnType<typeof useUpdateSkill>['mutateAsync'];
  deleteSkill: ReturnType<typeof useDeleteSkill>['mutateAsync'];
};

function useSkillMutations(): SkillMutationFns {
  return {
    createSkill: useCreateSkill(DEFER_INVALIDATION).mutateAsync,
    updateSkill: useUpdateSkill(DEFER_INVALIDATION).mutateAsync,
    deleteSkill: useDeleteSkill(DEFER_INVALIDATION).mutateAsync,
  };
}

async function applySkillChanges(
  changes: SkillChanges,
  mutations: SkillMutationFns,
): Promise<void> {
  for (const id of changes.deletes) await mutations.deleteSkill(id);
  for (const update of changes.updates) await mutations.updateSkill(update);
  for (const create of changes.creates) await mutations.createSkill(create);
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
  return useRowsSaveSubmit({
    items,
    form,
    savedText,
    skillsMessages,
    diffRows: (list, doc) => diffSkillRows(list, doc.rows),
    rowsError: (doc, skills) => skillRowsError(doc.rows, skills),
    useMutations: useSkillMutations,
    applyChanges: applySkillChanges,
    invalidate: invalidateSkillsQuery,
    resync: resyncSkills,
  });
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
