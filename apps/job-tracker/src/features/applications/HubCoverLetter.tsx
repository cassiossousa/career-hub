import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { useTranslation } from '../../i18n/Provider';
import {
  useCoverLetter,
  useDeleteCoverLetter,
  useUpsertCoverLetter,
} from '../../services/api/coverLetters';
import type { Application } from '../../services/types/application';
import { CoverLetterForm } from './CoverLetterForm';

export function HubCoverLetter({ application }: { application: Application }) {
  const { messages } = useTranslation();
  const letterQuery = useCoverLetter(application.id);
  const upsertMutation = useUpsertCoverLetter(application.id);
  const deleteMutation = useDeleteCoverLetter(application.id);

  if (letterQuery.isLoading) {
    return <LoadingState label={messages.common.loading} />;
  }
  if (letterQuery.isError) {
    return (
      <QueryErrorAlert
        error={letterQuery.error}
        subject={messages.applicationHub.tabs.coverLetter}
        onRetry={() => {
          void letterQuery.refetch();
        }}
      />
    );
  }

  return (
    <CoverLetterForm
      key={letterQuery.data?.id ?? 'new'}
      initial={letterQuery.data ?? null}
      upsertMutation={upsertMutation}
      deleteMutation={deleteMutation}
    />
  );
}
