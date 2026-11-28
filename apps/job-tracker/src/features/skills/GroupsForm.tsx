import { useQueryClient } from '@tanstack/react-query';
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

export function GroupsForm({ groups }: GroupsFormProps) {
  const { messages } = useTranslation();
  const queryClient = useQueryClient();
  const { mutateAsync: createGroup } = useCreateSkillGroup(DEFER_INVALIDATION);
  const { mutateAsync: renameGroup } = useRenameSkillGroup(DEFER_INVALIDATION);
  const { mutateAsync: deleteGroup } = useDeleteSkillGroup(DEFER_INVALIDATION);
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

  const handleSubmit = (event: React.FormEvent) => {
    beginSubmit(event, setFeedback);
    if (
      doc.rows.some((row) => row.original !== null && row.name.trim() === '')
    ) {
      setFeedback({ type: 'error', text: messages.skills.groupNameRequired });
      return;
    }
    if (
      doc.rows.some(
        (row) =>
          normalizeSkillGroupName(row.name) !== '' &&
          !isValidSkillGroupName(normalizeSkillGroupName(row.name)),
      )
    ) {
      setFeedback({ type: 'error', text: messages.skills.invalidGroupName });
      return;
    }
    if (findDuplicateGroupName(doc.rows) !== null) {
      setFeedback({ type: 'error', text: messages.skills.duplicateGroup });
      return;
    }
    const changes = diffGroupRows(groups, doc.rows);
    if (savedIfUnchanged(changes, setFeedback, messages.common.saved)) {
      return;
    }
    void runSkillSave(
      { setIsSaving, setFeedback },
      () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: SKILL_GROUPS_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: SKILLS_QUERY_KEY }),
          queryClient.invalidateQueries({
            queryKey: SKILL_GROUP_LABELS_QUERY_KEY,
          }),
        ]),
      async () => {
        for (const name of changes.deletes) await deleteGroup(name);
        for (const rename of changes.renames) {
          await renameGroup({
            group: rename.from,
            patch: { name: rename.to },
          });
        }
        for (const create of changes.creates) await createGroup(create);
      },
      messages.common.saved,
      () => {
        const fresh = queryClient.getQueryData<SkillGroupList>(
          SKILL_GROUPS_QUERY_KEY,
        );
        if (fresh !== undefined) {
          const next = { rows: toGroupRowDrafts(fresh.groups) };
          setDoc(next);
          setBaseline(next);
        } else {
          setBaseline(doc);
        }
      },
    );
  };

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
