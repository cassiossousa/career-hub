import { Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { ResumePdfHeader } from './ResumePdfHeader';
import {
  CertificationsSection,
  EducationSection,
  ExperienceSection,
  LanguagesSection,
  ProjectsSection,
  ResumePdfSection,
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

/**
 * Builds the canonical ordered resume blocks shared by the continuous
 * one-page renderer and the measured multi-page renderer.
 */
export function buildResumePdfBlocks(
  document: ResumePdfDocument,
  labels: ResumePdfViewerLabels,
): ResumePdfDocumentBlocks {
  const blocks: ResumePdfDocumentBlock[] = [];
  const sections: ResumePdfSectionDescriptor[] = [];
  const addEntries = <T,>(
    entries: T[] | undefined,
    entryGap: number,
    render: (slice: T[], bare: boolean) => ReactNode,
  ): void => {
    if (!entries?.length) return;
    const sectionIndex = sections.length;
    sections.push({
      entryGap,
      renderSlice: (start, count, bare) =>
        render(entries.slice(start, start + count), bare),
    });
    blocks.push({
      key: `section-${sectionIndex}`,
      kind: 'section',
      sectionIndex,
      entryGap,
      node: render(entries, false),
    });
  };

  blocks.push({
    key: 'header',
    kind: 'block',
    node: <ResumePdfHeader basics={document.basics} />,
  });
  if (document.summary) {
    blocks.push({
      key: 'summary',
      kind: 'block',
      node: (
        <ResumePdfSection title={labels.summary}>
          <Typography variant="body2">{document.summary}</Typography>
        </ResumePdfSection>
      ),
    });
  }
  addEntries(document.experience, 16, (slice, bare) => (
    <ExperienceSection title={labels.experience} entries={slice} bare={bare} />
  ));
  addEntries(document.projects, 16, (slice, bare) => (
    <ProjectsSection
      title={labels.projects}
      entries={slice}
      repositoryLabel={labels.repository}
      demoLabel={labels.demo}
      bare={bare}
    />
  ));
  if ((document.skillGroups ?? []).some((group) => group.items.length > 0)) {
    blocks.push({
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
  addEntries(document.education, 16, (slice, bare) => (
    <EducationSection title={labels.education} entries={slice} bare={bare} />
  ));
  addEntries(document.certifications, 8, (slice, bare) => (
    <CertificationsSection
      title={labels.certifications}
      entries={slice}
      bare={bare}
    />
  ));
  if (document.languages?.length) {
    blocks.push({
      key: 'languages',
      kind: 'block',
      node: (
        <LanguagesSection
          title={labels.languages}
          entries={document.languages}
        />
      ),
    });
  }
  return { blocks, sections };
}
