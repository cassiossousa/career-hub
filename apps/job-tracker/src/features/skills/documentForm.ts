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
