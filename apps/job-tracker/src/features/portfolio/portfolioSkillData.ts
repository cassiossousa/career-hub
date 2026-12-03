import { useMemo } from 'react';
import {
  useSkillGroupLabels,
  useSkillGroups,
  useSkills,
} from '../../services/api/skills';
import { derivePortfolioSkillGroups } from '../../services/portfolioSkillGroups';
import type { PortfolioContent } from '../../services/types/portfolio';

export type SkillData = ReturnType<typeof usePortfolioSkillData>;

export function usePortfolioSkillData(doc: PortfolioContent) {
  const skillsQuery = useSkills();
  const groupsQuery = useSkillGroups();
  const groupLabelsQuery = useSkillGroupLabels();
  const skillCatalog = skillsQuery.data?.skills;
  const skillNames = useMemo<readonly string[]>(
    () => skillCatalog?.map((skill) => skill.name) ?? [],
    [skillCatalog],
  );
  const groupOrder = groupsQuery.data?.groups.map((group) => group.name);
  const derivedSkillGroups = useMemo(
    () =>
      skillCatalog === undefined || groupOrder === undefined
        ? undefined
        : derivePortfolioSkillGroups(doc, skillCatalog, groupOrder),
    [doc, skillCatalog, groupOrder],
  );
  return {
    skillsQuery,
    groupsQuery,
    groupLabelsQuery,
    skillNames,
    derivedSkillGroups,
  };
}
