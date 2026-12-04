import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useDocumentDraft } from '../../app/useDocumentDraft';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
import {
  SKILL_GROUP_LABELS_QUERY_KEY,
  SKILLS_QUERY_KEY,
  useReplaceSkillGroupLabels,
  useUpdateSkill,
} from '../../services/api/skills';
import {
  applyLabelEdits,
  diffLabelEdits,
  type LabelChanges,
  type LabelEdits,
  labelEntryKey,
  toLabelEntries,
} from '../../services/skillLabels';
import type {
  Skill,
  SkillGroupDefinition,
  SkillGroupLabels,
} from '../../services/types/skills';
import type { Locale } from '../../types/locale';
import { LabelsTable } from './LabelsTable';
import { runSkillSave } from './saveFlow';

// Batch saves invalidate the skills queries once, after every mutation settles.
const DEFER_INVALIDATION = { onSuccess: () => undefined } as const;

interface LabelsDoc {
  edits: LabelEdits;
}

interface LabelsFormProps {
  skills: Skill[];
  groups: SkillGroupDefinition[];
  groupLabels: SkillGroupLabels[];
}

type LabelEntry = ReturnType<typeof toLabelEntries>[number];

interface LabelMutations {
  updateSkill: (
    update: LabelChanges['skillUpdates'][number],
  ) => Promise<unknown>;
  replaceGroupLabels: (
    update: LabelChanges['groupUpdates'][number],
  ) => Promise<unknown>;
}

async function applyLabelChanges(
  changes: LabelChanges,
  mutations: LabelMutations,
): Promise<void> {
  for (const update of changes.skillUpdates) {
    await mutations.updateSkill(update);
  }
  for (const update of changes.groupUpdates) {
    await mutations.replaceGroupLabels(update);
  }
}

function invalidateLabelsQueries(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: SKILLS_QUERY_KEY }),
    queryClient.invalidateQueries({
      queryKey: SKILL_GROUP_LABELS_QUERY_KEY,
    }),
  ]);
}

interface LabelsSubmitArgs {
  serverEntries: readonly LabelEntry[];
  edits: LabelEdits;
  setDoc: (doc: LabelsDoc) => void;
  setBaseline: (doc: LabelsDoc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
  savedText: string;
}

function useLabelsSubmit({
  serverEntries,
  edits,
  setDoc,
  setBaseline,
  setFeedback,
  setIsSaving,
  savedText,
}: LabelsSubmitArgs) {
  const queryClient = useQueryClient();
  const { mutateAsync: updateSkill } = useUpdateSkill(DEFER_INVALIDATION);
  const { mutateAsync: replaceGroupLabels } =
    useReplaceSkillGroupLabels(DEFER_INVALIDATION);

  return (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    const changes = diffLabelEdits(serverEntries, edits);
    if (
      changes.skillUpdates.length === 0 &&
      changes.groupUpdates.length === 0
    ) {
      setFeedback({ type: 'success', text: savedText });
      return;
    }
    const mutations: LabelMutations = {
      updateSkill: (update) =>
        updateSkill({ id: update.id, patch: { labels: update.labels } }),
      replaceGroupLabels: (update) =>
        replaceGroupLabels({ group: update.group, labels: update.labels }),
    };
    void runSkillSave(
      { setIsSaving, setFeedback },
      () => invalidateLabelsQueries(queryClient),
      () => applyLabelChanges(changes, mutations),
      {
        successText: savedText,
        // Clearing edits falls back to the refetched server labels.
        onSaved: () => {
          setDoc({ edits: {} });
          setBaseline({ edits: {} });
        },
      },
    );
  };
}

interface LabelEditArgs {
  serverEntries: readonly LabelEntry[];
  prev: LabelsDoc;
  key: string;
  locale: Locale;
  value: string;
}

function withLabelEdit({
  serverEntries,
  prev,
  key,
  locale,
  value,
}: LabelEditArgs): LabelsDoc {
  const entry = serverEntries.find((e) => labelEntryKey(e) === key);
  if (entry === undefined) return prev;
  const base = prev.edits[key] ?? entry.labels;
  return {
    edits: { ...prev.edits, [key]: { ...base, [locale]: value } },
  };
}

function createLabelChange(
  serverEntries: readonly LabelEntry[],
  setDoc: React.Dispatch<React.SetStateAction<LabelsDoc>>,
) {
  return (key: string, locale: Locale, value: string) => {
    setDoc((prev) =>
      withLabelEdit({ serverEntries, prev, key, locale, value }),
    );
  };
}

export function LabelsForm({ skills, groups, groupLabels }: LabelsFormProps) {
  const { messages } = useTranslation();
  const { doc, setDoc, baseline, setBaseline, feedback, setFeedback, blocker } =
    useDocumentDraft<LabelsDoc>({ edits: {} });
  const [isSaving, setIsSaving] = useState(false);
  const dirty = JSON.stringify(doc) !== JSON.stringify(baseline);

  const serverEntries = toLabelEntries(
    skills,
    groupLabels,
    groups.map((group) => group.name),
  );
  const rows = applyLabelEdits(serverEntries, doc.edits);

  const handleLabelChange = createLabelChange(serverEntries, setDoc);

  const handleSubmit = useLabelsSubmit({
    serverEntries,
    edits: doc.edits,
    setDoc,
    setBaseline,
    setFeedback,
    setIsSaving,
    savedText: messages.common.saved,
  });

  return (
    <EditorForm
      title={messages.skills.labelsTitle}
      description={messages.skills.labelsDescription}
      saveLabel={messages.skills.saveLabels}
      feedback={feedback}
      dirty={dirty}
      isSaving={isSaving}
      blocker={blocker}
      onSubmit={handleSubmit}
      data-agent-id="editor-form-labels-title"
    >
      <LabelsTable
        rows={rows}
        groupLabels={groupLabels}
        onLabelChange={handleLabelChange}
        disabled={isSaving}
      />
    </EditorForm>
  );
}
