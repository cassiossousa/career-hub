import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useDocumentForm } from '../../app/useDocumentForm';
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
} from '../../services/skills';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
  SkillListPage,
} from '../../services/types/skills';
import { SkillsTable } from './SkillsTable';
import { beginSubmit, runSkillSave, savedIfUnchanged } from './saveFlow';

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

function resyncSkills(args: {
  queryClient: QueryClient;
  setDoc: (doc: SkillsDoc) => void;
  setBaseline: (doc: SkillsDoc) => void;
  fallback: SkillsDoc;
}): void {
  const fresh = args.queryClient.getQueryData<SkillListPage>(SKILLS_QUERY_KEY);
  if (fresh === undefined) {
    args.setBaseline(args.fallback);
    return;
  }
  const next = { rows: toRowDrafts(fresh.skills) };
  args.setDoc(next);
  args.setBaseline(next);
}

interface SkillsSubmitArgs {
  skills: Skill[];
  doc: SkillsDoc;
  setDoc: (doc: SkillsDoc) => void;
  setBaseline: (doc: SkillsDoc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
  savedText: string;
  skillsMessages: ReturnType<typeof useTranslation>['messages']['skills'];
}

function useSkillsSubmit({
  skills,
  doc,
  setDoc,
  setBaseline,
  setFeedback,
  setIsSaving,
  savedText,
  skillsMessages,
}: SkillsSubmitArgs) {
  const queryClient = useQueryClient();
  const { mutateAsync: createSkill } = useCreateSkill(DEFER_INVALIDATION);
  const { mutateAsync: updateSkill } = useUpdateSkill(DEFER_INVALIDATION);
  const { mutateAsync: deleteSkill } = useDeleteSkill(DEFER_INVALIDATION);

  return (event: React.FormEvent) => {
    beginSubmit(event, setFeedback);
    const error = skillRowsError(doc.rows, skillsMessages);
    if (error !== null) {
      setFeedback({ type: 'error', text: error });
      return;
    }
    const changes = diffSkillRows(skills, doc.rows);
    if (savedIfUnchanged(changes, setFeedback, savedText)) return;
    void runSkillSave(
      { setIsSaving, setFeedback },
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
          resyncSkills({ queryClient, setDoc, setBaseline, fallback: doc });
        },
      },
    );
  };
}

export function SkillsForm({ skills, groups, groupLabels }: SkillsFormProps) {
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
  } = useDocumentForm({ rows: toRowDrafts(skills) });
  const handleSubmit = useSkillsSubmit({
    skills,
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
      title={messages.skills.title}
      saveLabel={messages.skills.save}
      feedback={feedback}
      dirty={dirty}
      isSaving={isSaving}
      blocker={blocker}
      onSubmit={handleSubmit}
    >
      <SkillsTable
        rows={doc.rows}
        onChange={bind('rows')}
        groups={groups}
        groupLabels={groupLabels}
        disabled={isSaving}
      />
    </EditorForm>
  );
}
