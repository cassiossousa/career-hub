import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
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
} from './documentForm';
import { GroupsTable } from './GroupsTable';
import {
  applyFreshRows,
  beginSubmit,
  runSkillSave,
  savedIfUnchanged,
} from './saveFlow';

// Batch saves invalidate the skills queries once, after every mutation settles.
const DEFER_INVALIDATION = { onSuccess: () => undefined } as const;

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

interface GroupMutations {
  remove: (name: string) => Promise<unknown>;
  rename: (args: {
    group: string;
    patch: { name: string };
  }) => Promise<unknown>;
  create: (value: GroupChanges['creates'][number]) => Promise<unknown>;
}

async function applyGroupChanges(
  changes: GroupChanges,
  mutations: GroupMutations,
): Promise<void> {
  for (const name of changes.deletes) await mutations.remove(name);
  for (const rename of changes.renames) {
    await mutations.rename({ group: rename.from, patch: { name: rename.to } });
  }
  for (const create of changes.creates) await mutations.create(create);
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

type GroupMutationFns = {
  createGroup: ReturnType<typeof useCreateSkillGroup>['mutateAsync'];
  renameGroup: ReturnType<typeof useRenameSkillGroup>['mutateAsync'];
  deleteGroup: ReturnType<typeof useDeleteSkillGroup>['mutateAsync'];
};

interface GroupSaveArgs extends GroupMutationFns {
  changes: GroupChanges;
  form: RowsDocumentForm<GroupsDoc>;
  queryClient: QueryClient;
  savedText: string;
}

function runGroupSave(args: GroupSaveArgs): void {
  const mutations: GroupMutations = {
    remove: (name) => args.deleteGroup(name),
    rename: (rename) =>
      args.renameGroup({ group: rename.group, patch: rename.patch }),
    create: (value) => args.createGroup(value),
  };
  void runSkillSave(
    {
      setIsSaving: args.form.setIsSaving,
      setFeedback: args.form.setFeedback,
    },
    () => invalidateGroupsQueries(args.queryClient),
    () => applyGroupChanges(args.changes, mutations),
    {
      successText: args.savedText,
      onSaved: () => {
        resyncGroups(args.queryClient, args.form);
      },
    },
  );
}

function useGroupsSubmit({
  items,
  form,
  savedText,
  skillsMessages,
}: GroupsSubmitArgs) {
  const queryClient = useQueryClient();
  const { mutateAsync: createGroup } = useCreateSkillGroup(DEFER_INVALIDATION);
  const { mutateAsync: renameGroup } = useRenameSkillGroup(DEFER_INVALIDATION);
  const { mutateAsync: deleteGroup } = useDeleteSkillGroup(DEFER_INVALIDATION);

  return (event: React.FormEvent) => {
    beginSubmit(event, form.setFeedback);
    const error = groupRowsError(form.doc.rows, skillsMessages);
    if (error !== null) {
      form.setFeedback({ type: 'error', text: error });
      return;
    }
    const changes = diffGroupRows(items, form.doc.rows);
    if (savedIfUnchanged(changes, form.setFeedback, savedText)) return;
    runGroupSave({
      changes,
      form,
      queryClient,
      savedText,
      createGroup,
      renameGroup,
      deleteGroup,
    });
  };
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
