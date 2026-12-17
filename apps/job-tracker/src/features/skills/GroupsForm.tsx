import type { QueryClient } from '@tanstack/react-query';
import { applyFreshRows } from '../../app/saveFlow';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
import { DEFER_INVALIDATION } from '../../services/api/apiFetch';
import {
  SKILL_GROUP_LABELS_QUERY_KEY,
  SKILL_GROUPS_QUERY_KEY,
  SKILLS_QUERY_KEY,
  useCreateSkillGroup,
  useDeleteSkillGroup,
  useRenameSkillGroup,
} from '../../services/api/skills';
import {
  diffGroupRows,
  findDuplicateGroupName,
  type GroupChanges,
  type GroupRowDraft,
  isValidSkillGroupName,
  normalizeSkillGroupName,
  toGroupRowDrafts,
} from '../../services/skillGroups';
import type {
  SkillGroupDefinition,
  SkillGroupList,
} from '../../services/types/skills';
import {
  type RowsDocumentForm,
  type RowsSubmitArgs,
  type SkillsMessages,
  useRowsDocumentForm,
  useRowsSaveSubmit,
} from './documentForm';
import { GroupsTable } from './GroupsTable';

interface GroupsFormProps {
  groups: SkillGroupDefinition[];
}

interface GroupsDoc {
  rows: GroupRowDraft[];
}

function groupRowsError(
  rows: readonly GroupRowDraft[],
  skills: SkillsMessages,
): string | null {
  if (rows.some((row) => row.original !== null && row.name.trim() === '')) {
    return skills.groupNameRequired;
  }
  const invalid = rows.some((row) => {
    const name = normalizeSkillGroupName(row.name);
    return name !== '' && !isValidSkillGroupName(name);
  });
  if (invalid) return skills.invalidGroupName;
  if (findDuplicateGroupName(rows) !== null) return skills.duplicateGroup;
  return null;
}

type GroupMutationFns = {
  createGroup: ReturnType<typeof useCreateSkillGroup>['mutateAsync'];
  renameGroup: ReturnType<typeof useRenameSkillGroup>['mutateAsync'];
  deleteGroup: ReturnType<typeof useDeleteSkillGroup>['mutateAsync'];
};

function useGroupMutations(): GroupMutationFns {
  return {
    createGroup: useCreateSkillGroup(DEFER_INVALIDATION).mutateAsync,
    renameGroup: useRenameSkillGroup(DEFER_INVALIDATION).mutateAsync,
    deleteGroup: useDeleteSkillGroup(DEFER_INVALIDATION).mutateAsync,
  };
}

async function applyGroupChanges(
  changes: GroupChanges,
  mutations: GroupMutationFns,
): Promise<void> {
  for (const name of changes.deletes) await mutations.deleteGroup(name);
  for (const rename of changes.renames) {
    await mutations.renameGroup({
      group: rename.from,
      patch: { name: rename.to },
    });
  }
  for (const create of changes.creates) await mutations.createGroup(create);
}

function invalidateGroupsQueries(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: SKILL_GROUPS_QUERY_KEY }),
    queryClient.invalidateQueries({ queryKey: SKILLS_QUERY_KEY }),
    queryClient.invalidateQueries({
      queryKey: SKILL_GROUP_LABELS_QUERY_KEY,
    }),
  ]);
}

function resyncGroups(
  queryClient: QueryClient,
  form: RowsDocumentForm<GroupsDoc>,
): void {
  const fresh = queryClient.getQueryData<SkillGroupList>(
    SKILL_GROUPS_QUERY_KEY,
  );
  applyFreshRows({
    fresh:
      fresh === undefined
        ? undefined
        : { rows: toGroupRowDrafts(fresh.groups) },
    fallback: form.doc,
    setDoc: form.setDoc,
    setBaseline: form.setBaseline,
  });
}

type GroupsSubmitArgs = RowsSubmitArgs<GroupsDoc, SkillGroupDefinition>;

function useGroupsSubmit({
  items,
  form,
  savedText,
  skillsMessages,
}: GroupsSubmitArgs) {
  return useRowsSaveSubmit({
    items,
    form,
    savedText,
    skillsMessages,
    diffRows: (list, doc) => diffGroupRows(list, doc.rows),
    rowsError: (doc, skills) => groupRowsError(doc.rows, skills),
    useMutations: useGroupMutations,
    applyChanges: applyGroupChanges,
    invalidate: invalidateGroupsQueries,
    resync: resyncGroups,
  });
}

export function GroupsForm({ groups }: GroupsFormProps) {
  const { messages } = useTranslation();
  const form = useRowsDocumentForm(toGroupRowDrafts(groups));
  const handleSubmit = useGroupsSubmit({
    items: groups,
    form,
    savedText: messages.common.saved,
    skillsMessages: messages.skills,
  });
  const { doc, feedback, blocker, bind, dirty, isSaving } = form;

  return (
    <EditorForm
      title={messages.skills.groupsTitle}
      saveLabel={messages.skills.saveGroups}
      feedback={feedback}
      dirty={dirty}
      isSaving={isSaving}
      blocker={blocker}
      onSubmit={handleSubmit}
      data-agent-id="editor-form-groups-title"
    >
      <GroupsTable
        rows={doc.rows}
        onChange={bind('rows')}
        disabled={isSaving}
        data-agent-id="groups-table"
      />
    </EditorForm>
  );
}
