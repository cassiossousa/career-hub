import { Container, Stack, Typography } from '@mui/material';
import { useTranslation } from '../../i18n/Provider';
import { usePortfolioSiteData } from '../../services/portfolio/siteData';

export default function Home() {
  const { locale } = useTranslation();
  const { document } = usePortfolioSiteData(locale);

  const { basics, summary } = document;

  return (
    <Container component="section" maxWidth="md" sx={{ py: 6 }}>
      <Stack spacing={2}>
        <Typography variant="h1" component="h1">
          {basics.fullName}
        </Typography>
        {basics.headline && (
          <Typography variant="h3" component="h2">
            {basics.headline}
          </Typography>
        )}
        {basics.subtitle && (
          <Typography variant="h6" component="p">
            {basics.subtitle}
          </Typography>
        )}
        {summary && <Typography align="justify">{summary}</Typography>}
      </Stack>
    </Container>
  );
}
