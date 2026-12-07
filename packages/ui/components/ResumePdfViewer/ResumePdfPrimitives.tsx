import { Box, Divider, Stack, Typography } from '@mui/material';
import { Fragment, type ReactNode } from 'react';

export function ResumePdfSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Stack component="section" spacing={1}>
      {/* Keep the title glued to the first content: `break-inside` stops a
          break between title and rule, `break-after` stops one between the
          rule and the first entry when printing. */}
      <Stack spacing={0.25} sx={{ breakInside: 'avoid', breakAfter: 'avoid' }}>
        <Typography component="h3" variant="h6">
          {title}
        </Typography>
        <Divider />
      </Stack>
      {children}
    </Stack>
  );
}

export function BulletList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {items.map((item) => (
        <Box component="li" key={item} sx={{ typography: 'body2' }}>
          {item}
        </Box>
      ))}
    </Box>
  );
}

export function ResumeEntry({
  title,
  subtitle,
  meta,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  meta?: (string | undefined)[] | undefined;
  children?: ReactNode;
}) {
  const metaParts = meta?.filter((part): part is string => Boolean(part));
  return (
    <Box component="article" sx={{ breakInside: 'avoid' }}>
      <Stack component="header" spacing={0}>
        <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        {subtitle ? (
          <Typography variant="body2" sx={{ mt: -0.5 }}>
            {subtitle}
          </Typography>
        ) : null}
        {metaParts?.length ? (
          <Typography
            variant="caption"
            // +1px equalizes the ink gap with title-to-company (line-height
            // half-leading differs per variant).
            sx={{ color: 'text.secondary', mt: 0.125 }}
          >
            {metaParts.join(' | ')}
          </Typography>
        ) : null}
      </Stack>
      {children ? <Box sx={{ mt: 0.5 }}>{children}</Box> : null}
    </Box>
  );
}

export function ResumeEntrySection<T>({
  title,
  entries,
  spacing = 2,
  entryKey,
  renderEntry,
  bare = false,
}: {
  title: string;
  entries?: T[] | undefined;
  spacing?: number;
  entryKey: (entry: T) => string;
  renderEntry: (entry: T) => ReactNode;
  /** Renders only the entries - used when a section continues on a later page. */
  bare?: boolean | undefined;
}) {
  if (!entries?.length) return null;
  const list = (
    <Stack spacing={spacing}>
      {entries.map((entry) => (
        <Fragment key={entryKey(entry)}>{renderEntry(entry)}</Fragment>
      ))}
    </Stack>
  );
  if (bare) return list;
  return <ResumePdfSection title={title}>{list}</ResumePdfSection>;
}

export interface EntrySectionProps<T> {
  title: string;
  entries?: T[] | undefined;
  /** Renders only the entries - used when a section continues on a later page. */
  bare?: boolean | undefined;
}
