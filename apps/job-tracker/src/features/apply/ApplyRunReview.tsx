import { EmptyState } from '@career-hub/ui/components';
import { useParams } from 'react-router-dom';
import { QueryGate } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import { useApplyRun } from '../../services/api/applyRuns';
import { ApplyRunReviewBody } from './ApplyRunReviewBody';

export function ApplyRunReview() {
  const { id } = useParams<{ id: string }>();
  const parsed = id === undefined ? Number.NaN : Number.parseInt(id, 10);
  const runId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  const { messages } = useTranslation();
  const runQuery = useApplyRun(runId ?? 0, { enabled: runId !== null });

  if (runId === null) {
    return <EmptyState title={messages.apply.notFound} />;
  }

  return (
    <QueryGate
      query={runQuery}
      subject={messages.apply.reviewTitle}
      empty={<EmptyState title={messages.apply.notFound} />}
    >
      {(run) => <ApplyRunReviewBody key={run.id} run={run} />}
    </QueryGate>
  );
}
