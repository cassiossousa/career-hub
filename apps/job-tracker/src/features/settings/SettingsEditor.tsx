import { EmptyState } from '@career-hub/ui/components';
import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { PageContainer } from '../../components/PageContainer/PageContainer';
import { PageHeader } from '../../components/PageHeader/PageHeader';
import { PortfolioQueryGate } from '../../components/PortfolioQueryGate/PortfolioQueryGate';
import { useTranslation } from '../../i18n/Provider';
import type { Portfolio } from '../../services/types/portfolio';
import { FiltersForm } from './FiltersForm';
import { RecommendationsPrefsCard } from './RecommendationsPrefsCard';

type SettingsMessages = ReturnType<typeof useTranslation>['messages'];

function EmptyPortfolio({ messages }: { messages: SettingsMessages }) {
  return (
    <EmptyState
      title={messages.settings.noPortfolio}
      action={
        <Button
          component={RouterLink}
          to={routePaths.portfolio}
          variant="contained"
        >
          {messages.settings.openPortfolio}
        </Button>
      }
    />
  );
}

function SettingsBody({
  portfolio,
  messages,
}: {
  portfolio: Portfolio | undefined;
  messages: SettingsMessages;
}) {
  if (portfolio === undefined) {
    return <EmptyPortfolio messages={messages} />;
  }
  const documents = portfolio.documents;
  const locales = Object.keys(documents).toSorted();
  const locale = locales.includes('en') ? 'en' : (locales[0] ?? 'en');
  const content = documents[locale];

  if (content === undefined) {
    return <EmptyPortfolio messages={messages} />;
  }

  return (
    <FiltersForm
      key={locale}
      locale={locale}
      content={content}
      filters={portfolio.filters}
    />
  );
}

export function SettingsEditor() {
  const { messages } = useTranslation();

  return (
    <PortfolioQueryGate subject={messages.settings.title}>
      {({ portfolio }) => (
        <PageContainer maxWidth={720}>
          <PageHeader
            title={messages.settings.title}
            subtitle={messages.settings.description}
          />
          <RecommendationsPrefsCard />
          <SettingsBody portfolio={portfolio} messages={messages} />
        </PageContainer>
      )}
    </PortfolioQueryGate>
  );
}
