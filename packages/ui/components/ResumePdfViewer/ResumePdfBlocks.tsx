import { Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { ResumePdfHeader } from './ResumePdfHeader';
import { ResumePdfSection } from './ResumePdfPrimitives';
import {
  CertificationsSection,
  EducationSection,
  ExperienceSection,
  LanguagesSection,
  ProjectsSection,
  SkillGroupsSection,
} from './ResumePdfSections';
import type {
  ResumePdfBlockKind,
  ResumePdfDocument,
  ResumePdfViewerLabels,
} from './types';

export interface ResumePdfDocumentBlock {
  key: string;
  kind: ResumePdfBlockKind;
  node: ReactNode;
  sectionIndex?: number | undefined;
  entryGap?: number | undefined;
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

function addEntries<T>(
  build: BlockBuild,
  entries: T[] | undefined,
  entryGap: number,
  render: (slice: T[], bare: boolean) => ReactNode,
): void {
  if (!entries?.length) return;
  const sectionIndex = build.sections.length;
  build.sections.push({
    entryGap,
    renderSlice: (start, count, bare) =>
      render(entries.slice(start, start + count), bare),
  });
  pushBlock(build, {
    key: `section-${sectionIndex}`,
    kind: 'section',
    sectionIndex,
    entryGap,
    node: render(entries, false),
  });
}

function addHeader(build: BlockBuild, document: ResumePdfDocument): void {
  pushBlock(build, {
    key: 'header',
    kind: 'block',
    node: <ResumePdfHeader basics={document.basics} />,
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

function addCareerSections(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): void {
  addEntries(build, document.experience, 16, (slice, bare) => (
    <ExperienceSection title={labels.experience} entries={slice} bare={bare} />
  ));
  addEntries(build, document.projects, 16, (slice, bare) => (
    <ProjectsSection
      title={labels.projects}
      entries={slice}
      repositoryLabel={labels.repository}
      demoLabel={labels.demo}
      bare={bare}
    />
  ));
}

function addEducationSections(
  build: BlockBuild,
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): void {
  addEntries(build, document.education, 16, (slice, bare) => (
    <EducationSection title={labels.education} entries={slice} bare={bare} />
  ));
  addEntries(build, document.certifications, 8, (slice, bare) => (
    <CertificationsSection
      title={labels.certifications}
      entries={slice}
      bare={bare}
    />
  ));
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
): ResumePdfDocumentBlocks {
  const build: BlockBuild = { blocks: [], sections: [] };
  addHeader(build, document);
  addSummary(build, document, labels);
  addCareerSections(build, document, labels);
  addSkillGroups(build, document, labels);
  addEducationSections(build, document, labels);
  addLanguages(build, document, labels);
  return build;
}
