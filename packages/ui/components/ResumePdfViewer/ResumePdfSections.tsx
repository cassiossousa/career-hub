import { Stack, Typography } from '@mui/material';
import {
  BulletList,
  type EntrySectionProps,
  ResumeEntry,
  ResumeEntrySection,
  type ResumeLinkItem,
  ResumePdfSection,
  SeparatedLinkList,
} from './ResumePdfPrimitives';
import type {
  ResumePdfCertificationEntry,
  ResumePdfEducationEntry,
  ResumePdfExperienceEntry,
  ResumePdfLanguageEntry,
  ResumePdfProjectEntry,
  ResumePdfSkillGroup,
  ResumeProjectLayout,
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

function projectLinkItems(
  entry: ResumePdfProjectEntry,
  repositoryLabel: string,
  demoLabel: string,
): ResumeLinkItem[] {
  const items: ResumeLinkItem[] = [];
  if (entry.repoUrl)
    items.push({ href: entry.repoUrl, label: repositoryLabel });
  if (entry.demoUrl) items.push({ href: entry.demoUrl, label: demoLabel });
  return items;
}

function ProjectLinks({
  entry,
  repositoryLabel,
  demoLabel,
  showLinks,
}: {
  entry: ResumePdfProjectEntry;
  repositoryLabel: string;
  demoLabel: string;
  showLinks: boolean;
}) {
  if (!showLinks) return null;
  return (
    <SeparatedLinkList
      items={projectLinkItems(entry, repositoryLabel, demoLabel)}
    />
  );
}

function ProjectEntry({
  entry,
  repositoryLabel,
  demoLabel,
  showLinks,
}: {
  entry: ResumePdfProjectEntry;
  repositoryLabel: string;
  demoLabel: string;
  showLinks: boolean;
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
          showLinks={showLinks}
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
  layout = 'single',
  showLinks = true,
}: {
  title: string;
  entries?: ResumePdfProjectEntry[] | undefined;
  repositoryLabel: string;
  demoLabel: string;
  bare?: boolean | undefined;
  layout?: ResumeProjectLayout | undefined;
  /** When false, repository/demo links are omitted (print output mode). */
  showLinks?: boolean | undefined;
}) {
  return (
    <ResumeEntrySection
      title={title}
      entries={entries}
      bare={bare}
      columns={layout === 'columns' ? 2 : 1}
      entryKey={(entry) => entry.title}
      renderEntry={(entry) => (
        <ProjectEntry
          entry={entry}
          repositoryLabel={repositoryLabel}
          demoLabel={demoLabel}
          showLinks={showLinks}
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
    .map((group) => ({
      key: group.category,
      node: (
        <>
          <Typography component="span" variant="body2" sx={{ fontWeight: 700 }}>
            {group.category}:
          </Typography>{' '}
          {group.items.join(', ')}
        </>
      ),
    }));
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
        items={entries.map((entry) => ({
          key: entry.name,
          node: (
            <>
              <Typography
                component="span"
                variant="body2"
                sx={{ fontWeight: 700 }}
              >
                {entry.name}
              </Typography>
              {entry.proficiency ? ` - ${entry.proficiency}` : null}
            </>
          ),
        }))}
      />
    </ResumePdfSection>
  );
}
