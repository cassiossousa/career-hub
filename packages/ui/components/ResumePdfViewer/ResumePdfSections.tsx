import { Link, Stack, Typography } from '@mui/material';
import { Fragment } from 'react';
import {
  BulletList,
  type EntrySectionProps,
  ResumeEntry,
  ResumeEntrySection,
  ResumePdfSection,
} from './ResumePdfPrimitives';
import type {
  ResumePdfCertificationEntry,
  ResumePdfEducationEntry,
  ResumePdfExperienceEntry,
  ResumePdfLanguageEntry,
  ResumePdfProjectEntry,
  ResumePdfSkillGroup,
} from './types';

export function ExperienceSection(
  props: EntrySectionProps<ResumePdfExperienceEntry>,
) {
  return (
    <ResumeEntrySection
      {...props}
      entryKey={(entry) => `${entry.company}-${entry.role}-${entry.period}`}
      renderEntry={(entry) => (
        <ResumeEntry
          title={entry.role}
          subtitle={entry.company}
          meta={[entry.location, entry.period]}
        >
          <BulletList items={entry.bullets} />
        </ResumeEntry>
      )}
    />
  );
}

function ProjectLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noreferrer"
      color="inherit"
      variant="caption"
    >
      {label}
    </Link>
  );
}

function ProjectLinks({
  entry,
  repositoryLabel,
  demoLabel,
}: {
  entry: ResumePdfProjectEntry;
  repositoryLabel: string;
  demoLabel: string;
}) {
  const links = [
    entry.repoUrl ? { href: entry.repoUrl, label: repositoryLabel } : null,
    entry.demoUrl ? { href: entry.demoUrl, label: demoLabel } : null,
  ].filter((link) => link !== null);
  if (links.length === 0) return null;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
    >
      {links.map((link, index) => (
        <Fragment key={link.href}>
          {index > 0 ? (
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              -
            </Typography>
          ) : null}
          <ProjectLink href={link.href} label={link.label} />
        </Fragment>
      ))}
    </Stack>
  );
}

function ProjectEntry({
  entry,
  repositoryLabel,
  demoLabel,
}: {
  entry: ResumePdfProjectEntry;
  repositoryLabel: string;
  demoLabel: string;
}) {
  return (
    <ResumeEntry
      title={entry.title}
      meta={
        entry.technologies?.length ? [entry.technologies.join(', ')] : undefined
      }
    >
      <Stack spacing={0.5}>
        <ProjectLinks
          entry={entry}
          repositoryLabel={repositoryLabel}
          demoLabel={demoLabel}
        />
        <BulletList items={entry.highlights} />
      </Stack>
    </ResumeEntry>
  );
}

export function ProjectsSection({
  title,
  entries,
  repositoryLabel,
  demoLabel,
  bare,
}: {
  title: string;
  entries?: ResumePdfProjectEntry[] | undefined;
  repositoryLabel: string;
  demoLabel: string;
  bare?: boolean | undefined;
}) {
  return (
    <ResumeEntrySection
      title={title}
      entries={entries}
      bare={bare}
      entryKey={(entry) => entry.title}
      renderEntry={(entry) => (
        <ProjectEntry
          entry={entry}
          repositoryLabel={repositoryLabel}
          demoLabel={demoLabel}
        />
      )}
    />
  );
}

export function SkillGroupsSection({
  title,
  groups,
}: {
  title: string;
  groups?: ResumePdfSkillGroup[] | undefined;
}) {
  const items = (groups ?? [])
    .filter((group) => group.items.length > 0)
    .map((group) => `${group.category}: ${group.items.join(', ')}`);
  if (items.length === 0) return null;
  return (
    <ResumePdfSection title={title}>
      <BulletList items={items} />
    </ResumePdfSection>
  );
}

export function EducationSection(
  props: EntrySectionProps<ResumePdfEducationEntry>,
) {
  return (
    <ResumeEntrySection
      {...props}
      entryKey={(entry) => `${entry.institution}-${entry.degree}`}
      renderEntry={(entry) => (
        <ResumeEntry
          title={
            entry.fieldOfStudy
              ? `${entry.degree} - ${entry.fieldOfStudy}`
              : entry.degree
          }
          subtitle={entry.institution}
          meta={entry.period ? [entry.period] : undefined}
        >
          {entry.details ? (
            <Typography variant="body2">{entry.details}</Typography>
          ) : null}
        </ResumeEntry>
      )}
    />
  );
}

export function CertificationsSection(
  props: EntrySectionProps<ResumePdfCertificationEntry>,
) {
  return (
    <ResumeEntrySection
      {...props}
      spacing={1}
      entryKey={(entry) => entry.name}
      renderEntry={(entry) => (
        <ResumeEntry
          title={entry.name}
          subtitle={entry.issuer}
          meta={entry.year ? [entry.year] : undefined}
        />
      )}
    />
  );
}

export function LanguagesSection({
  title,
  entries,
}: {
  title: string;
  entries?: ResumePdfLanguageEntry[] | undefined;
}) {
  if (!entries?.length) return null;
  return (
    <ResumePdfSection title={title}>
      <BulletList
        items={entries.map((entry) =>
          entry.proficiency
            ? `${entry.name} - ${entry.proficiency}`
            : entry.name,
        )}
      />
    </ResumePdfSection>
  );
}
