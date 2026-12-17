import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import {
  applyFreshRows,
  beginSubmit,
  runSaveFlow,
  savedIfUnchanged,
} from '../../app/saveFlow';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useDocumentForm } from '../../app/useDocumentForm';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
import { DEFER_INVALIDATION } from '../../services/api/apiFetch';
import {
  PROFILE_FACTS_QUERY_KEY,
  type UpsertProfileFactVariables,
  useDeleteProfileFact,
  useUpsertProfileFact,
} from '../../services/api/facts';
import {
  diffFactRows,
  type FactChanges,
  type FactRowDraft,
  type FactRowError,
  findFactRowError,
  toFactRowDrafts,
} from '../../services/facts';
import type {
  ProfileFact,
  ProfileFactListPage,
} from '../../services/types/facts';
import { FactsTable } from './FactsTable';

const ROW_ERRORS: Record<FactRowError, keyof FactsFormMessages> = {
  keyRequired: 'keyRequired',
  invalidKey: 'invalidKey',
  duplicateKey: 'duplicateKey',
  valueRequired: 'valueRequired',
};

interface FactsFormMessages {
  keyRequired: string;
  invalidKey: string;
  duplicateKey: string;
  valueRequired: string;
}

interface FactsFormProps {
  facts: ProfileFact[];
}

interface FactsDoc {
  rows: FactRowDraft[];
}

interface DocumentSync {
  doc: FactsDoc;
  setDoc: (doc: FactsDoc) => void;
  setBaseline: (doc: FactsDoc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
}

interface FactMutations {
  upsert: (vars: UpsertProfileFactVariables) => Promise<unknown>;
  remove: (key: string) => Promise<unknown>;
}

async function applyFactChanges(
  changes: FactChanges,
  mutations: FactMutations,
): Promise<void> {
  for (const key of changes.deletes) await mutations.remove(key);
  for (const change of changes.upserts) {
    await mutations.upsert({ key: change.key, fact: change.fact });
  }
}

function resyncFacts(
  queryClient: QueryClient,
  doc: FactsDoc,
  setDoc: (doc: FactsDoc) => void,
  setBaseline: (doc: FactsDoc) => void,
): void {
  const fresh = queryClient.getQueryData<ProfileFactListPage>(
    PROFILE_FACTS_QUERY_KEY,
  );
  applyFreshRows({
    fresh:
      fresh === undefined ? undefined : { rows: toFactRowDrafts(fresh.facts) },
    fallback: doc,
    setDoc,
    setBaseline,
  });
}

interface FactsSubmitArgs extends DocumentSync {
  facts: ProfileFact[];
  rowErrorText: (error: FactRowError) => string;
  savedText: string;
}

function useFactsSubmit({
  facts,
  doc,
  setDoc,
  setBaseline,
  setFeedback,
  setIsSaving,
  rowErrorText,
  savedText,
}: FactsSubmitArgs) {
  const queryClient = useQueryClient();
  const { mutateAsync: upsertFact } = useUpsertProfileFact(DEFER_INVALIDATION);
  const { mutateAsync: deleteFact } = useDeleteProfileFact(DEFER_INVALIDATION);

  return (event: React.FormEvent) => {
    beginSubmit(event, setFeedback);
    const rowError = findFactRowError(doc.rows);
    if (rowError !== null) {
      setFeedback({ type: 'error', text: rowErrorText(rowError) });
      return;
    }
    const changes = diffFactRows(facts, doc.rows);
    if (savedIfUnchanged(changes, setFeedback, savedText)) return;
    void runSaveFlow(
      { setIsSaving, setFeedback },
      () =>
        queryClient.invalidateQueries({ queryKey: PROFILE_FACTS_QUERY_KEY }),
      () =>
        applyFactChanges(changes, { upsert: upsertFact, remove: deleteFact }),
      {
        successText: savedText,
        onSaved: () => {
          resyncFacts(queryClient, doc, setDoc, setBaseline);
        },
      },
    );
  };
}

export function FactsForm({ facts }: FactsFormProps) {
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
  } = useDocumentForm<FactsDoc>({ rows: toFactRowDrafts(facts) });

  const handleSubmit = useFactsSubmit({
    facts,
    doc,
    setDoc,
    setBaseline,
    setFeedback,
    setIsSaving,
    rowErrorText: (error) => messages.facts[ROW_ERRORS[error]],
    savedText: messages.common.saved,
  });

  return (
    <EditorForm
      title={messages.facts.title}
      saveLabel={messages.facts.save}
      feedback={feedback}
      dirty={dirty}
      isSaving={isSaving}
      blocker={blocker}
      onSubmit={handleSubmit}
      data-agent-id="editor-form-title"
    >
      <FactsTable
        rows={doc.rows}
        onChange={bind('rows')}
        disabled={isSaving}
        data-agent-id="facts-table"
      />
    </EditorForm>
  );
}
