import { Container, Stack, Typography } from '@mui/material';
import { useMemo } from 'react';
import { useTranslation } from '../../i18n/Provider';
import { usePortfolioSiteData } from '../../services/portfolio/siteData';
import {
  mapSiteExperienceToRoles,
  sortRolesByStart,
} from '../../services/portfolio/siteMappers';
import ResumeDocument from './ResumeDocument';

export default function Resume() {
  const { locale, messages: t } = useTranslation();
  const { document, projects } = usePortfolioSiteData(locale);

  const roles = useMemo(
    () =>
      document === null
        ? []
        : sortRolesByStart(mapSiteExperienceToRoles(document, t, locale)),
    [document, locale, t],
  );

  return (
    <Container
      component="section"
      maxWidth="md"
      sx={{ py: 6, '@media print': { py: 0, px: 0 } }}
    >
      <Stack spacing={3}>
        <Stack spacing={2} sx={{ '@media print': { display: 'none' } }}>
          <Typography variant="h1" component="h1">
            {t.resume.title}
          </Typography>
        </Stack>
        {document === null ? (
          <Typography>{t.errors.contentUnavailable}</Typography>
        ) : (
          <ResumeDocument
            document={document}
            roles={roles}
            projects={projects}
            printLabel={t.resume.printAction}
          />
        )}
      </Stack>
    </Container>
  );
}
