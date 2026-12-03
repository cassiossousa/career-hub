import { useState } from 'react';
import type { useTranslation } from '../../i18n/Provider';
import type { useUpsertCoverLetter } from '../../services/api/coverLetters';
import type { CoverLetter } from '../../services/types/coverLetter';

export type CoverLetterMessages = ReturnType<
  typeof useTranslation
>['messages']['applicationHub']['coverLetter'];

function pickDraft(value: string | null | undefined, fallback: string): string {
  return value ?? fallback;
}

export function seedCoverLetterDraft(
  initial: CoverLetter | null,
  locale: string,
) {
  return {
    localeDraft: pickDraft(initial?.locale, locale),
    subjectDraft: pickDraft(initial?.subject, ''),
    bodyDraft: pickDraft(initial?.bodyText, ''),
  };
}

export function useCoverLetterDrafts(
  seed: ReturnType<typeof seedCoverLetterDraft>,
) {
  const [localeDraft, setLocaleDraft] = useState(seed.localeDraft);
  const [subjectDraft, setSubjectDraft] = useState(seed.subjectDraft);
  const [bodyDraft, setBodyDraft] = useState(seed.bodyDraft);
  const [bodyError, setBodyError] = useState(false);
  return {
    localeDraft,
    setLocaleDraft,
    subjectDraft,
    setSubjectDraft,
    bodyDraft,
    setBodyDraft,
    bodyError,
    setBodyError,
  };
}

function trimmedSubject(subjectDraft: string): string | null {
  const trimmed = subjectDraft.trim();
  return trimmed === '' ? null : trimmed;
}

export function createCoverLetterSave(
  drafts: ReturnType<typeof useCoverLetterDrafts>,
  upsertMutation: ReturnType<typeof useUpsertCoverLetter>,
) {
  return () => {
    if (drafts.bodyDraft.trim() === '') {
      drafts.setBodyError(true);
      return;
    }
    drafts.setBodyError(false);
    upsertMutation.mutate({
      locale: drafts.localeDraft,
      subject: trimmedSubject(drafts.subjectDraft),
      bodyText: drafts.bodyDraft,
    });
  };
}
