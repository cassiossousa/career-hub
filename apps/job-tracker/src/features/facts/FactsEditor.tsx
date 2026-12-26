import { LoadingState } from '../../components/AsyncStatus/AsyncStatus';
import { QueryErrorAlert } from '../../components/AsyncStatus/QueryStatus';
import { PageContainer } from '../../components/PageContainer/PageContainer';
import { PageHeader } from '../../components/PageHeader/PageHeader';
import { useTranslation } from '../../i18n/Provider';
import { useProfileFacts } from '../../services/api/facts';
import { FactsForm } from './FactsForm';

export function FactsEditor() {
  const { messages } = useTranslation();
  const factsQuery = useProfileFacts();

  if (factsQuery.isLoading) {
    return <LoadingState label={messages.common.loading} />;
  }

  const facts = factsQuery.data?.facts;
  if (facts === undefined) {
    if (factsQuery.isError) {
      return (
        <QueryErrorAlert
          error={factsQuery.error}
          subject={messages.facts.title}
          onRetry={() => void factsQuery.refetch()}
        />
      );
    }
    return <LoadingState label={messages.common.loading} />;
  }

  return (
    <PageContainer>
      <PageHeader
        title={messages.facts.title}
        subtitle={messages.facts.description}
      />
      <FactsForm facts={facts} />
    </PageContainer>
  );
}
