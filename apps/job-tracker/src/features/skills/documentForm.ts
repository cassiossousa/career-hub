import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { beginSubmit, runSaveFlow, savedIfUnchanged } from '../../app/saveFlow';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { useDocumentForm } from '../../app/useDocumentForm';
import type { Translation } from '../../types/i18n';

export type SkillsMessages = Translation['skills'];

export interface RowsDocumentForm<Doc> {
  doc: Doc;
  setDoc: (doc: Doc) => void;
  setBaseline: (doc: Doc) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
  setIsSaving: (saving: boolean) => void;
}

export interface RowsSubmitArgs<Doc, TItem> {
  items: TItem[];
  form: RowsDocumentForm<Doc>;
  savedText: string;
  skillsMessages: SkillsMessages;
}

export function useRowsDocumentForm<TRow>(rows: TRow[]) {
  return useDocumentForm({ rows });
}

type SaveChanges = Parameters<typeof savedIfUnchanged>[0];

export interface RowsSaveSubmitConfig<
  Doc,
  TItem,
  TChanges extends SaveChanges,
  TMutations,
> extends RowsSubmitArgs<Doc, TItem> {
  diffRows: (items: TItem[], doc: Doc) => TChanges;
  rowsError: (doc: Doc, skills: SkillsMessages) => string | null;
  /** Mutation hooks for this editor; invoked unconditionally each render. */
  useMutations: () => TMutations;
  applyChanges: (changes: TChanges, mutations: TMutations) => Promise<void>;
  invalidate: (queryClient: QueryClient) => Promise<unknown>;
  resync: (queryClient: QueryClient, form: RowsDocumentForm<Doc>) => void;
}

/** Shared submit handler for the rows editors: validate, diff, skip when
 * unchanged, then run the save flow and resync from fresh query data. */
export function useRowsSaveSubmit<
  Doc,
  TItem,
  TChanges extends SaveChanges,
  TMutations,
>({
  items,
  form,
  savedText,
  skillsMessages,
  diffRows,
  rowsError,
  useMutations,
  applyChanges,
  invalidate,
  resync,
}: RowsSaveSubmitConfig<Doc, TItem, TChanges, TMutations>): (
  event: FormEvent,
) => void {
  const queryClient = useQueryClient();
  const mutations = useMutations();
  return (event: FormEvent) => {
    beginSubmit(event, form.setFeedback);
    const error = rowsError(form.doc, skillsMessages);
    if (error !== null) {
      form.setFeedback({ type: 'error', text: error });
      return;
    }
    const changes = diffRows(items, form.doc);
    if (savedIfUnchanged(changes, form.setFeedback, savedText)) return;
    void runSaveFlow(
      { setIsSaving: form.setIsSaving, setFeedback: form.setFeedback },
      () => invalidate(queryClient),
      () => applyChanges(changes, mutations),
      {
        successText: savedText,
        onSaved: () => {
          resync(queryClient, form);
        },
      },
    );
  };
}
