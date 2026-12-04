import type { FormEvent } from 'react';
import type { FormFeedback } from '../../app/useDocumentDraft';
import { errorMessage } from '../../components/AsyncStatus/AsyncStatus';
import type { GroupChanges } from '../../services/skillGroups';
import type { LabelChanges } from '../../services/skillLabels';
import type { SkillChanges } from '../../services/skillRows';

type RowChanges = SkillChanges | GroupChanges | LabelChanges;

interface SaveContext {
  setIsSaving: (saving: boolean) => void;
  setFeedback: (feedback: FormFeedback | null) => void;
}

export function beginSubmit(
  event: FormEvent,
  setFeedback: (feedback: FormFeedback | null) => void,
): void {
  event.preventDefault();
  setFeedback(null);
}

function hasRowChanges(changes: RowChanges): boolean {
  return Object.values(changes).some(
    (list) => Array.isArray(list) && list.length > 0,
  );
}

/** Shows the saved confirmation and returns true when there is nothing to save. */
export function savedIfUnchanged(
  changes: RowChanges,
  setFeedback: (feedback: FormFeedback | null) => void,
  savedText: string,
): boolean {
  if (hasRowChanges(changes)) return false;
  setFeedback({ type: 'success', text: savedText });
  return true;
}

/** Resyncs the editor doc from a fresh query result, falling back to baseline. */
export function applyFreshRows<Doc>(args: {
  fresh: Doc | undefined;
  fallback: Doc;
  setDoc: (doc: Doc) => void;
  setBaseline: (doc: Doc) => void;
}): void {
  if (args.fresh === undefined) {
    args.setBaseline(args.fallback);
    return;
  }
  args.setDoc(args.fresh);
  args.setBaseline(args.fresh);
}

/**
 * Shared batch-save flow for the skills editors: runs the mutations, then
 * invalidates the relevant queries on both success and failure so the tables
 * resync with whatever the server actually persisted.
 */
export interface SkillSaveOptions {
  successText: string;
  onSaved?: (() => void) | undefined;
}

export async function runSkillSave(
  { setIsSaving, setFeedback }: SaveContext,
  invalidate: () => Promise<unknown>,
  work: () => Promise<void>,
  { successText, onSaved }: SkillSaveOptions,
): Promise<void> {
  setIsSaving(true);
  try {
    await work();
    await invalidate();
    onSaved?.();
    setFeedback({ type: 'success', text: successText });
  } catch (error) {
    await invalidate();
    setFeedback({ type: 'error', text: errorMessage(error) });
  } finally {
    setIsSaving(false);
  }
}
