import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useDocumentForm } from '../../app/useDocumentForm';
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
} from '../../services/skills';
import type {
  SkillGroupDefinition,
  SkillGroupList,
} from '../../services/types/skills';
import { GroupsTable } from './GroupsTable';
import { beginSubmit, runSkillSave, savedIfUnchanged } from './saveFlow';

// Batch saves invalidate the skills queries once, after every mutation settles.
const DEFER_INVALIDATION = { onSuccess: () => undefined } as const;

interface GroupsFormProps {
  groups: SkillGroupDefinition[];
}

interface GroupsDoc {
  rows: GroupRowDraft[];
}

type GroupsMessages = ReturnType<typeof useTranslation>['messages']['skills'];

function groupRowsError(
  rows: readonly GroupRowDraft[],
  skills: GroupsMessages,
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

function resyncGroups(args: {
  queryClient: QueryClient;
  setDoc: (doc: GroupsDoc) => void;
  setBaseline: (doc: GroupsDoc) => void;
  fallback: GroupsDoc;
}): void {
  const fresh = args.queryClient.getQueryData<SkillGroupList>(
    SKILL_GROUPS_QUERY_KEY,
  );
  if (fresh === undefined) {
    args.setBaseline(args.fallback);
    return;
  }
  const next = { rows: toGroupRowDrafts(fresh.groups) };
  args.setDoc(next);
  args.setBaseline(next);
}

interface GroupsSubmitArgs {
  groups: SkillGroupDefinition[];
  doc: GroupsDoc;
  setDoc: (doc: GroupsDoc) => void;
  setBaseline: (doc: GroupsDoc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
  savedText: string;
  skillsMessages: GroupsMessages;
}

function useGroupsSubmit({
  groups,
  doc,
  setDoc,
  setBaseline,
  setFeedback,
  setIsSaving,
  savedText,
  skillsMessages,
}: GroupsSubmitArgs) {
  const queryClient = useQueryClient();
  const { mutateAsync: createGroup } = useCreateSkillGroup(DEFER_INVALIDATION);
  const { mutateAsync: renameGroup } = useRenameSkillGroup(DEFER_INVALIDATION);
  const { mutateAsync: deleteGroup } = useDeleteSkillGroup(DEFER_INVALIDATION);

  return (event: React.FormEvent) => {
    beginSubmit(event, setFeedback);
    const error = groupRowsError(doc.rows, skillsMessages);
    if (error !== null) {
      setFeedback({ type: 'error', text: error });
      return;
    }
    const changes = diffGroupRows(groups, doc.rows);
    if (savedIfUnchanged(changes, setFeedback, savedText)) return;
    const mutations: GroupMutations = {
      remove: (name) => deleteGroup(name),
      rename: (args) => renameGroup(args),
      create: (value) => createGroup(value),
    };
    void runSkillSave(
      { setIsSaving, setFeedback },
      () => invalidateGroupsQueries(queryClient),
      () => applyGroupChanges(changes, mutations),
      {
        successText: savedText,
        onSaved: () =>
          resyncGroups({
            queryClient,
            setDoc,
            setBaseline,
            fallback: doc,
          }),
      },
    );
  };
}

export function GroupsForm({ groups }: GroupsFormProps) {
  const { messages } = useTranslation();
  const {
    doc,
    setDoc,
    setBaseline,
    feedback,
    setFeedback,
    blocker,
    bind,
    dirty,
    isSaving,
    setIsSaving,
  } = useDocumentForm({ rows: toGroupRowDrafts(groups) });
  const handleSubmit = useGroupsSubmit({
    groups,
    doc,
    setDoc,
    setBaseline,
    setFeedback,
    setIsSaving,
    savedText: messages.common.saved,
    skillsMessages: messages.skills,
  });

  return (
    <EditorForm
      title={messages.skills.groupsTitle}
      saveLabel={messages.skills.saveGroups}
      feedback={feedback}
      dirty={dirty}
      isSaving={isSaving}
      blocker={blocker}
      onSubmit={handleSubmit}
    >
      <GroupsTable
        rows={doc.rows}
        onChange={bind('rows')}
        disabled={isSaving}
      />
    </EditorForm>
  );
}
