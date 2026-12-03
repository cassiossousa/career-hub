import { Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { EmptyState } from '../../components/AsyncStatus/AsyncStatus';
import { LocaleSelect } from '../../components/LocaleSelect/LocaleSelect';
import { PortfolioQueryGate } from '../../components/PortfolioQueryGate/PortfolioQueryGate';
import { useTranslation } from '../../i18n/Provider';
import type { PortfolioContent } from '../../services/types/portfolio';
import { LOCALES, type Locale } from '../../types/locale';
import { PortfolioForm } from './PortfolioForm';

const EMPTY_CONTENT: PortfolioContent = {
  basics: {
    fullName: '',
    links: [],
  },
  summary: '',
  experience: [],
  skillGroups: [],
  projects: [],
  languages: [],
};

function PortfolioLocaleSelect({
  value,
  onChange,
}: {
  value: Locale;
  onChange: (locale: Locale) => void;
}) {
  const { messages } = useTranslation();
  return (
    <LocaleSelect
      value={value}
      onChange={onChange}
      label={messages.portfolio.locale}
      labelId="portfolio-locale-label"
    />
  );
}

function PortfolioEditorHeader({
  selectedLocale,
  onLocaleChange,
}: {
  selectedLocale: Locale;
  onLocaleChange: (locale: Locale) => void;
}) {
  const { messages } = useTranslation();
  return (
    <Stack
      direction="row"
      sx={{
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        rowGap: 2,
      }}
    >
      <Typography component="h1" variant="h5">
        {messages.portfolio.title}
      </Typography>
      <PortfolioLocaleSelect value={selectedLocale} onChange={onLocaleChange} />
    </Stack>
  );
}

interface PortfolioEditorContentProps {
  documents: Partial<Record<string, PortfolioContent>>;
  missing: boolean;
  selectedLocale: Locale;
  onLocaleChange: (locale: Locale) => void;
}

function PortfolioEditorContent({
  documents,
  missing,
  selectedLocale,
  onLocaleChange,
}: PortfolioEditorContentProps) {
  const { messages } = useTranslation();
  const initial = documents[selectedLocale] ?? EMPTY_CONTENT;
  return (
    <Stack spacing={3}>
      <PortfolioEditorHeader
        selectedLocale={selectedLocale}
        onLocaleChange={onLocaleChange}
      />
      {documents[selectedLocale] === undefined && !missing && (
        <EmptyState
          title={messages.portfolio.noDocumentForLocale.replace(
            '{locale}',
            selectedLocale,
          )}
        />
      )}
      <PortfolioForm
        key={selectedLocale}
        locale={selectedLocale}
        initial={initial}
      />
      <Button
        component={RouterLink}
        to={routePaths.applications}
        variant="text"
        sx={{ alignSelf: 'flex-start' }}
      >
        {messages.common.back}
      </Button>
    </Stack>
  );
}

export function PortfolioEditor() {
  const { messages, locale } = useTranslation();
  // ?locale= selects which portfolio document is edited; unknown values
  // fall back to the UI locale. Shareable like ?view=preview.
  const [searchParams, setSearchParams] = useSearchParams();
  const paramLocale = searchParams.get('locale');
  const selectedLocale = LOCALES.find((l) => l === paramLocale) ?? locale;

  const onLocaleChange = (next: Locale) => {
    const params = new URLSearchParams(searchParams);
    params.set('locale', next);
    setSearchParams(params);
  };

  return (
    <PortfolioQueryGate subject={messages.portfolio.title}>
      {({ portfolio, missing }) => (
        <PortfolioEditorContent
          documents={portfolio?.documents ?? {}}
          missing={missing}
          selectedLocale={selectedLocale}
          onLocaleChange={onLocaleChange}
        />
      )}
    </PortfolioQueryGate>
  );
}
