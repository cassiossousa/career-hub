import { Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { ResumePdfSection, SeparatedLinkList } from './ResumePdfPrimitives';
import {
  CertificationsSection,
  EducationSection,
  ExperienceSection,
  LanguagesSection,
  ProjectsSection,
  SkillGroupsSection,
} from './ResumePdfSections';
import type {
  ResumeOutputMode,
  ResumePdfBasics,
  ResumePdfBlockKind,
  ResumePdfDocument,
  ResumePdfViewerLabels,
  ResumeProjectLayout,
} from './types';

const secondaryTextSx = { color: 'text.secondary' } as const;

function ResumePdfHeader({
  basics,
  outputMode,
}: {
  basics: ResumePdfBasics;
  outputMode: ResumeOutputMode;
}) {
  const title = [basics.headline, basics.subtitle]
    .filter((part): part is string => Boolean(part))
    .join(' - ');
  // Print output shows bare destinations; PDF output keeps labeled anchors.
  const linkItems = basics.links.map((link) =>
    outputMode === 'print'
      ? { href: link.url, label: link.url }
      : { href: link.url, label: link.label },
  );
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
      <SeparatedLinkList
        centered
        items={linkItems}
        linkStyle={outputMode === 'print' ? 'plain' : 'anchors'}
      />
    </Stack>
  );
}

export interface ResumePdfDocumentBlock {
  key: string;
  kind: ResumePdfBlockKind;
  node: ReactNode;
  sectionIndex?: number | undefined;
  entryGap?: number | undefined;
  /** Entries per row for columned sections; drives row-packed measurement. */
  columns?: 1 | 2 | undefined;
}

interface ResumePdfSectionDescriptor {
  entryGap: number;
  renderSlice: (start: number, count: number, bare: boolean) => ReactNode;
}

export interface ResumePdfDocumentBlocks {
  blocks: ResumePdfDocumentBlock[];
  sections: ResumePdfSectionDescriptor[];
}

interface BlockBuild {
  blocks: ResumePdfDocumentBlock[];
  sections: ResumePdfSectionDescriptor[];
}

function pushBlock(build: BlockBuild, block: ResumePdfDocumentBlock): void {
  build.blocks.push(block);
}

interface EntriesSpec<T> {
  entryGap: number;
  render: (slice: T[], bare: boolean) => ReactNode;
  columns?: 1 | 2 | undefined;
}

function addEntries<T>(
  build: BlockBuild,
  entries: T[] | undefined,
  spec: EntriesSpec<T>,
): void {
  if (!entries?.length) return;
  const sectionIndex = build.sections.length;
  build.sections.push({
    entryGap: spec.entryGap,
    renderSlice: (start, count, bare) =>
      spec.render(entries.slice(start, start + count), bare),
  });
  pushBlock(build, {
    key: `section-${sectionIndex}`,
    kind: 'section',
    sectionIndex,
    entryGap: spec.entryGap,
    columns: spec.columns,
    node: spec.render(entries, false),
  });
}

function addHeader(
  build: BlockBuild,
  document: ResumePdfDocument,
  outputMode: ResumeOutputMode,
): void {
  pushBlock(build, {
    key: 'header',
    kind: 'block',
    node: <ResumePdfHeader basics={document.basics} outputMode={outputMode} />,
  });
}

function addSummary(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): void {
  if (!document.summary) return;
  pushBlock(build, {
    key: 'summary',
    kind: 'block',
    node: (
      <ResumePdfSection title={labels.summary}>
        <Typography variant="body2">{document.summary}</Typography>
      </ResumePdfSection>
    ),
  });
}

export interface ResumePdfBlockOptions {
  /** Projects section layout; defaults to a single-column stack. */
  projectLayout?: ResumeProjectLayout | undefined;
  /** Output mode; 'pdf' keeps anchors, 'print' shows URLs and drops project links. */
  outputMode?: ResumeOutputMode | undefined;
}

function addCareerSections(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
  options: ResumePdfBlockOptions,
): void {
  addEntries(build, document.experience, {
    entryGap: 16,
    render: (slice, bare) => (
      <ExperienceSection
        title={labels.experience}
        entries={slice}
        bare={bare}
      />
    ),
  });
  addEntries(build, document.projects, {
    entryGap: 16,
    render: (slice, bare) => (
      <ProjectsSection
        title={labels.projects}
        entries={slice}
        repositoryLabel={labels.repository}
        demoLabel={labels.demo}
        bare={bare}
        layout={options.projectLayout}
        showLinks={options.outputMode !== 'print'}
      />
    ),
    columns: options.projectLayout === 'columns' ? 2 : 1,
  });
}

function addEducationSections(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): void {
  addEntries(build, document.education, {
    entryGap: 16,
    render: (slice, bare) => (
      <EducationSection title={labels.education} entries={slice} bare={bare} />
    ),
  });
  addEntries(build, document.certifications, {
    entryGap: 8,
    render: (slice, bare) => (
      <CertificationsSection
        title={labels.certifications}
        entries={slice}
        bare={bare}
      />
    ),
  });
}

function addSkillGroups(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): void {
  if (!(document.skillGroups ?? []).some((group) => group.items.length > 0)) {
    return;
  }
  pushBlock(build, {
    key: 'skillGroups',
    kind: 'block',
    node: (
      <SkillGroupsSection
        title={labels.skillGroups}
        groups={document.skillGroups}
      />
    ),
  });
}

function addLanguages(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): void {
  if (!document.languages?.length) return;
  pushBlock(build, {
    key: 'languages',
    kind: 'block',
    node: (
      <LanguagesSection title={labels.languages} entries={document.languages} />
    ),
  });
}

/**
 * Builds the canonical ordered resume blocks shared by the continuous
 * one-page renderer and the measured multi-page renderer.
 */
export function buildResumePdfBlocks(
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
  options: ResumePdfBlockOptions = {},
): ResumePdfDocumentBlocks {
  const outputMode = options.outputMode ?? 'pdf';
  const build: BlockBuild = { blocks: [], sections: [] };
  addHeader(build, document, outputMode);
  addSummary(build, document, labels);
  addCareerSections(build, document, labels, { ...options, outputMode });
  addSkillGroups(build, document, labels);
  addEducationSections(build, document, labels);
  addLanguages(build, document, labels);
  return build;
}
