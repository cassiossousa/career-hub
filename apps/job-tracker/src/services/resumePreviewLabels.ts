import type { ResumePdfViewerLabels } from '@career-hub/ui/components';
import type { Translation } from '../types/i18n';
import type { ResumePreviewCopy } from './resumePreview';

export interface ResumePreviewLabels {
  copy: ResumePreviewCopy;
  labels: ResumePdfViewerLabels;
}

/** Localized copy + viewer labels shared by every resume PDF preview. */
export function buildResumePreviewLabels(
  messages: Translation,
): ResumePreviewLabels {
  const t = messages.resumes.sections;
  return {
    copy: {
      presentLabel: messages.resumes.experience.present,
      linkKindLabels: messages.resumes.basics.linkKinds,
      skillCategoryLabels: messages.resumes.skillGroups.categories,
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
  };
}
