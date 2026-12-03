import { Link, Stack, Typography } from '@mui/material';
import { Fragment } from 'react';
import type { ResumePdfBasics } from './types';

const secondaryTextSx = { color: 'text.secondary' } as const;

function HeaderLinks({ links }: { links: ResumePdfBasics['links'] }) {
  if (links.length === 0) return null;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
      }}
    >
      {links.map((link, index) => (
        <Fragment key={`${link.label}-${link.url}`}>
          {index > 0 ? (
            <Typography component="span" variant="caption" sx={secondaryTextSx}>
              -
            </Typography>
          ) : null}
          <Link
            href={link.url}
            target="_blank"
            rel="noreferrer"
            color="inherit"
            variant="caption"
          >
            {link.label}
          </Link>
        </Fragment>
      ))}
    </Stack>
  );
}

export function ResumePdfHeader({ basics }: { basics: ResumePdfBasics }) {
  const title = [basics.headline, basics.subtitle]
    .filter((part): part is string => Boolean(part))
    .join(' - ');
  return (
    <Stack
      component="header"
      spacing={1}
      sx={{ alignItems: 'center', textAlign: 'center' }}
    >
      <Typography component="h2" variant="h5">
        {basics.fullName}
      </Typography>
      {title ? (
        <Typography component="p" variant="body2" sx={secondaryTextSx}>
          {title}
        </Typography>
      ) : null}
      {basics.location ? (
        <Typography variant="caption" sx={secondaryTextSx}>
          {basics.location}
        </Typography>
      ) : null}
      <HeaderLinks links={basics.links} />
    </Stack>
  );
}
