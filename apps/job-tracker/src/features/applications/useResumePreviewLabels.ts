import { useMemo } from 'react';
import { useSkillGroupLabels } from '../../services/api/skills';
import type { Translation } from '../../types/i18n';

/** Localized preview copy + viewer labels shared by resume previews. */
export function useResumePreviewLabels(messages: Translation) {
  const groupLabelsQuery = useSkillGroupLabels();
  return useMemo(() => {
    const t = messages.resumes.sections;
    return {
      copy: {
        presentLabel: messages.resumes.experience.present,
        linkKindLabels: messages.resumes.basics.linkKinds,
        skillGroupLabels: groupLabelsQuery.data?.groups ?? [],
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
  }, [messages, groupLabelsQuery.data]);
}
