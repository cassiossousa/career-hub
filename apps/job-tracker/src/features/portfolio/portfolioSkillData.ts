import { useSkillGroupLabels } from '../../services/api/skills';

export type SkillData = ReturnType<typeof usePortfolioSkillData>;

/**
 * Skill groups are derived server-side on portfolio reads; the editor only
 * needs the catalog group labels to render category display names.
 */
export function usePortfolioSkillData() {
  const groupLabelsQuery = useSkillGroupLabels();
  return {
    groupLabelsQuery,
    groupLabels: groupLabelsQuery.data?.groups ?? [],
  };
}
