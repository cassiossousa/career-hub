import { Box, Container, Link, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useTranslation } from '../i18n/Provider';
import type { Locale } from '../types/i18n';

const currentYear = new Date().getFullYear();
const SECONDARY_TEXT_SX = { color: 'text.secondary' } as const;

interface FooterProps {
  /** ISO timestamp of the committed snapshot backing the site content. */
  contentUpdatedAt?: string | null;
}

function formatContentDate(
  value: string | null,
  locale: Locale,
): string | null {
  if (value === null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(date);
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" variant="body2">
      {children}
    </Link>
  );
}

function FooterIdentity() {
  const { messages: t } = useTranslation();

  return (
    <Stack spacing={0.5}>
      <Typography variant="subtitle1" component="p">
        {t.home.name}
      </Typography>
      <Typography variant="body2" sx={SECONDARY_TEXT_SX}>
        {t.home.title}
      </Typography>
    </Stack>
  );
}

function FooterNav() {
  const { messages: t } = useTranslation();

  return (
    <Stack
      component="nav"
      aria-label={t.navigation.footerLabel}
      direction="row"
      spacing={3}
    >
      <FooterLink href={`https://github.com/${t.home.username}`}>
        {t.links.github}
      </FooterLink>
      <FooterLink href={`https://linkedin.com/in/${t.home.username}`}>
        {t.links.linkedin}
      </FooterLink>
    </Stack>
  );
}

function FooterMeta({ contentUpdatedAt }: { contentUpdatedAt: string | null }) {
  const { locale, messages: t } = useTranslation();
  const formattedDate = formatContentDate(contentUpdatedAt, locale);

  return (
    <Stack spacing={0.5} sx={{ textAlign: { xs: 'left', md: 'right' } }}>
      <Typography variant="body2" sx={SECONDARY_TEXT_SX}>
        © {currentYear} {t.home.name}
      </Typography>
      {formattedDate !== null && (
        <Typography variant="body2" sx={SECONDARY_TEXT_SX}>
          {t.footer.contentUpdated.replace('{date}', formattedDate)}
        </Typography>
      )}
    </Stack>
  );
}

export default function Footer({ contentUpdatedAt = null }: FooterProps) {
  return (
    <Box
      component="footer"
      sx={{
        gridColumn: '1 / -1',
        borderTop: 1,
        borderColor: 'divider',
        '@media print': { display: 'none' },
      }}
    >
      <Container maxWidth="md" sx={{ py: 5 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={3}
          sx={{ justifyContent: 'space-between' }}
        >
          <FooterIdentity />
          <FooterNav />
          <FooterMeta contentUpdatedAt={contentUpdatedAt} />
        </Stack>
      </Container>
    </Box>
  );
}
