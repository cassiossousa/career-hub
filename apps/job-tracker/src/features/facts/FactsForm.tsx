import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useDocumentForm } from '../../app/useDocumentForm';
import { errorMessage } from '../../components/AsyncStatus/AsyncStatus';
import { EditorForm } from '../../components/EditorForm/EditorForm';
import { useTranslation } from '../../i18n/Provider';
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

// Batch saves invalidate the facts query once, after every mutation settles.
const DEFER_INVALIDATION = { onSuccess: () => undefined } as const;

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

interface PersistFactChangesArgs {
  changes: FactChanges;
  doc: FactsDoc;
  queryClient: QueryClient;
  deleteFact: (key: string) => Promise<unknown>;
  upsertFact: (vars: UpsertProfileFactVariables) => Promise<unknown>;
  setDoc: (doc: FactsDoc) => void;
  setBaseline: (doc: FactsDoc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
  savedText: string;
}

async function persistFactChanges(args: PersistFactChangesArgs) {
  const invalidate = () =>
    args.queryClient.invalidateQueries({ queryKey: PROFILE_FACTS_QUERY_KEY });
  try {
    for (const key of args.changes.deletes) await args.deleteFact(key);
    for (const change of args.changes.upserts) {
      await args.upsertFact({ key: change.key, fact: change.fact });
    }
    await invalidate();
    const fresh = args.queryClient.getQueryData<ProfileFactListPage>(
      PROFILE_FACTS_QUERY_KEY,
    );
    if (fresh !== undefined) {
      const next = { rows: toFactRowDrafts(fresh.facts) };
      args.setDoc(next);
      args.setBaseline(next);
    } else {
      args.setBaseline(args.doc);
    }
    args.setFeedback({ type: 'success', text: args.savedText });
  } catch (error) {
    await invalidate();
    args.setFeedback({ type: 'error', text: errorMessage(error) });
  } finally {
    args.setIsSaving(false);
  }
}

interface FactsSubmitArgs {
  facts: ProfileFact[];
  doc: FactsDoc;
  setDoc: (doc: FactsDoc) => void;
  setBaseline: (doc: FactsDoc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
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
    event.preventDefault();
    setFeedback(null);
    const rowError = findFactRowError(doc.rows);
    if (rowError !== null) {
      setFeedback({ type: 'error', text: rowErrorText(rowError) });
      return;
    }
    const changes = diffFactRows(facts, doc.rows);
    if (changes.upserts.length === 0 && changes.deletes.length === 0) {
      setFeedback({ type: 'success', text: savedText });
      return;
    }
    setIsSaving(true);
    void persistFactChanges({
      changes,
      doc,
      queryClient,
      deleteFact,
      upsertFact,
      setDoc,
      setBaseline,
      setFeedback,
      setIsSaving,
      savedText,
    });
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
    >
      <FactsTable rows={doc.rows} onChange={bind('rows')} disabled={isSaving} />
    </EditorForm>
  );
}
