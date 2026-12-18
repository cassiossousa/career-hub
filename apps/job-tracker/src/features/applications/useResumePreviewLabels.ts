import type {
  ResumeOutputModeLabels,
  ResumePdfMarginLabels,
  ResumePdfViewerLabels,
  ResumePdfZoomLabels,
  ResumeProjectLayoutLabels,
} from '@career-hub/ui/components';
import { useMemo } from 'react';
import { useSkillGroupLabels } from '../../services/api/skills';
import type { ResumePreviewCopy } from '../../services/resumePreview';
import type { SkillGroupLabels } from '../../services/types/skills';
import type { Translation } from '../../types/i18n';

interface ResumePreviewLabels {
  copy: ResumePreviewCopy;
  labels: ResumePdfViewerLabels;
  marginLabels: ResumePdfMarginLabels;
  outputModeLabels: ResumeOutputModeLabels;
  projectLayoutLabels: ResumeProjectLayoutLabels;
  zoomLabels: ResumePdfZoomLabels;
}

/** Localized copy + viewer labels shared by every resume PDF preview. */
function buildResumePreviewLabels(
  messages: Translation,
  skillGroupLabels: readonly SkillGroupLabels[] = [],
): ResumePreviewLabels {
  const t = messages.resumes.sections;
  return {
    copy: {
      presentLabel: messages.resumes.experience.present,
      linkKindLabels: messages.resumes.basics.linkKinds,
      skillGroupLabels,
    },
    labels: {
      summary: t.summary,
      experience: t.experience,
      projects: t.projects,
      skillGroups: t.skillGroups,
      education: t.education,
      certifications: t.certifications,
      languages: t.languages,
      repository: messages.resumes.preview.repository,
      demo: messages.resumes.preview.demo,
    },
    projectLayoutLabels: messages.resumes.preview.projectLayout,
    outputModeLabels: messages.resumes.preview.outputMode,
    zoomLabels: messages.resumes.preview.zoom,
    marginLabels: messages.resumes.preview.margins,
  };
}

/** Localized preview copy + viewer labels shared by resume previews. */
export function useResumePreviewLabels(messages: Translation) {
  const groupLabelsQuery = useSkillGroupLabels();
  return useMemo(
    () =>
      buildResumePreviewLabels(messages, groupLabelsQuery.data?.groups ?? []),
    [messages, groupLabelsQuery.data],
  );
}
