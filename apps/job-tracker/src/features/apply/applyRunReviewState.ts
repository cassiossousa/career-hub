import { useState } from 'react';
import {
  useRedraftApplyRun,
  useReviewApplyRun,
} from '../../services/api/applyRuns';
import {
  dirtyAnswerEdits,
  draftAnswersFromRun,
} from '../../services/applyReview';
import type { ApplyRun, ApplyRunReview } from '../../services/types/applyRun';

export function applyRunFlags(run: ApplyRun) {
  return {
    editable:
      run.status === 'ready_for_review' ||
      (run.status === 'needs_human' && run.formFields.length > 0),
    reviewable: run.status === 'ready_for_review',
    retryable: run.status === 'failed' || run.status === 'needs_human',
  };
}

function useRedraftApply(
  run: ApplyRun,
  setDraft: React.Dispatch<React.SetStateAction<Record<string, string>>>,
) {
  const redraftMutation = useRedraftApplyRun();

  const redraft = () => {
    redraftMutation.mutate(
      { id: run.id },
      {
        onSuccess: (updated) => {
          setDraft(draftAnswersFromRun(updated));
        },
      },
    );
  };

  const redraftField = (fieldKey: string) => {
    redraftMutation.mutate(
      { id: run.id, fieldKey },
      {
        onSuccess: (updated) => {
          const next = updated.proposedAnswers[fieldKey];
          setDraft((prev) => ({ ...prev, [fieldKey]: next?.value ?? '' }));
        },
      },
    );
  };

  return { redraftMutation, redraft, redraftField };
}

function useReviewSends(run: ApplyRun, draft: Record<string, string>) {
  const reviewMutation = useReviewApplyRun();

  const sendReview = (action: ApplyRunReview['action']) => {
    reviewMutation.mutate({ id: run.id, review: { action } });
  };

  const saveAnswers = () => {
    const edits = dirtyAnswerEdits(draft, run);
    if (Object.keys(edits).length === 0) return;
    reviewMutation.mutate({
      id: run.id,
      review: { action: 'edit', answers: edits },
    });
  };

  const approve = () => {
    const edits = dirtyAnswerEdits(draft, run);
    if (Object.keys(edits).length === 0) {
      sendReview('approve');
      return;
    }
    reviewMutation.mutate(
      { id: run.id, review: { action: 'edit', answers: edits } },
      {
        onSuccess: () => {
          reviewMutation.mutate({
            id: run.id,
            review: { action: 'approve' },
          });
        },
      },
    );
  };

  return {
    reviewMutation,
    sendReview,
    saveAnswers,
    approve,
    dirty: Object.keys(dirtyAnswerEdits(draft, run)).length > 0,
  };
}

export function useApplyRunReview(run: ApplyRun) {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    draftAnswersFromRun(run),
  );
  const redraft = useRedraftApply(run, setDraft);
  const review = useReviewSends(run, draft);

  return {
    draft,
    setDraft,
    dirty: review.dirty,
    pending:
      review.reviewMutation.isPending || redraft.redraftMutation.isPending,
    reviewMutation: review.reviewMutation,
    redraftMutation: redraft.redraftMutation,
    redraft: redraft.redraft,
    redraftField: redraft.redraftField,
    sendReview: review.sendReview,
    saveAnswers: review.saveAnswers,
    approve: review.approve,
  };
}
