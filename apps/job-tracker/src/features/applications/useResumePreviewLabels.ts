import { useMemo } from 'react';
import { useSkillGroupLabels } from '../../services/api/skills';
import { buildResumePreviewLabels } from '../../services/resumePreviewLabels';
import type { Translation } from '../../types/i18n';

/** Localized preview copy + viewer labels shared by resume previews. */
export function useResumePreviewLabels(messages: Translation) {
  const groupLabelsQuery = useSkillGroupLabels();
  return useMemo(
    () =>
      buildResumePreviewLabels(messages, groupLabelsQuery.data?.groups ?? []),
    [messages, groupLabelsQuery.data],
  );
}
