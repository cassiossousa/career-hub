import { Box, Divider, Grid, Link, Stack, Typography } from '@mui/material';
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

export interface ResumeLinkItem {
  href: string;
  label: string;
}

const SECONDARY_TEXT_COLOR = 'text.secondary';

function PrintUrlSuffix({ href }: { href: string }) {
  // Printed pages lose the href - keep the destination visible
  // without cluttering the screen rendering.
  return (
    <Box
      component="span"
      data-print-url
      sx={{
        display: 'none',
        color: SECONDARY_TEXT_COLOR,
        '@media print': { display: 'inline' },
      }}
    >
      {` (${href})`}
    </Box>
  );
}

function ResumeLink({ item }: { item: ResumeLinkItem }) {
  return (
    <Link
      href={item.href}
      target="_blank"
      rel="noreferrer"
      color="inherit"
      variant="caption"
    >
      {item.label}
      {item.label !== item.href ? <PrintUrlSuffix href={item.href} /> : null}
    </Link>
  );
}

function PlainLinkText({ item }: { item: ResumeLinkItem }) {
  // Print output keeps destinations readable without clickable anchors.
  return (
    <Typography component="span" variant="caption">
      {item.href}
    </Typography>
  );
}

export type ResumeLinkListStyle = 'anchors' | 'plain';

/** Row of caption links separated by a dash; renders nothing when empty. */
export function SeparatedLinkList({
  items,
  centered = false,
  linkStyle = 'anchors',
}: {
  items: ResumeLinkItem[];
  centered?: boolean | undefined;
  /** 'plain' renders destinations as text - no anchors, no print suffix. */
  linkStyle?: ResumeLinkListStyle | undefined;
}) {
  if (items.length === 0) return null;
  const renderItem =
    linkStyle === 'plain'
      ? (item: ResumeLinkItem) => <PlainLinkText item={item} />
      : (item: ResumeLinkItem) => <ResumeLink item={item} />;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center',
        flexWrap: 'wrap',
        ...(centered ? { justifyContent: 'center' } : {}),
      }}
    >
      {items.map((item, index) => (
        <Fragment key={`${item.label}-${item.href}`}>
          {index > 0 ? (
            <Typography
              component="span"
              variant="caption"
              sx={{ color: SECONDARY_TEXT_COLOR }}
            >
              -
            </Typography>
          ) : null}
          {renderItem(item)}
        </Fragment>
      ))}
    </Stack>
  );
}

export type BulletListItem = string | { key: string; node: ReactNode };

export function BulletList({ items }: { items: BulletListItem[] }) {
  if (items.length === 0) return null;
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {items.map((item) => {
        const key = typeof item === 'string' ? item : item.key;
        const node = typeof item === 'string' ? item : item.node;
        return (
          <Box component="li" key={key} sx={{ typography: 'body2' }}>
            {node}
          </Box>
        );
      })}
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
            sx={{ color: SECONDARY_TEXT_COLOR, mt: 0.125 }}
          >
            {metaParts.join(' | ')}
          </Typography>
        ) : null}
      </Stack>
      {children ? <Box sx={{ mt: 0.5 }}>{children}</Box> : null}
    </Box>
  );
}

interface ResumeEntryListProps<T> {
  entries: T[];
  spacing: number;
  /** 2 lays entries out in a responsive two-column grid (one column on xs). */
  columns?: 1 | 2 | undefined;
  entryKey: (entry: T) => string;
  renderEntry: (entry: T) => ReactNode;
}

function ResumeEntryList<T>({
  entries,
  spacing,
  columns,
  entryKey,
  renderEntry,
}: ResumeEntryListProps<T>) {
  if (columns !== 2) {
    return (
      <Stack spacing={spacing}>
        {entries.map((entry) => (
          <Fragment key={entryKey(entry)}>{renderEntry(entry)}</Fragment>
        ))}
      </Stack>
    );
  }
  return (
    <Grid container spacing={spacing}>
      {entries.map((entry) => (
        <Grid
          key={entryKey(entry)}
          // Fixed 50% cells: the document is always A4-width, so the
          // columns choice must not collapse on narrow viewports.
          size={6}
          sx={{ display: 'flex', flexDirection: 'column' }}
        >
          {renderEntry(entry)}
        </Grid>
      ))}
    </Grid>
  );
}

export function ResumeEntrySection<T>({
  title,
  entries,
  spacing = 2,
  columns,
  entryKey,
  renderEntry,
  bare = false,
}: {
  title: string;
  entries?: T[] | undefined;
  spacing?: number;
  /** 2 lays entries out in a responsive two-column grid (one column on xs). */
  columns?: 1 | 2 | undefined;
  entryKey: (entry: T) => string;
  renderEntry: (entry: T) => ReactNode;
  /** Renders only the entries - used when a section continues on a later page. */
  bare?: boolean | undefined;
}) {
  if (!entries?.length) return null;
  const list = (
    <ResumeEntryList
      entries={entries}
      spacing={spacing}
      columns={columns}
      entryKey={entryKey}
      renderEntry={renderEntry}
    />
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
