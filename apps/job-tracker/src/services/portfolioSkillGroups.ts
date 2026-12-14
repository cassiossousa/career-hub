import { skillNameKey } from './skillRows';
import type { PortfolioContent, SkillGroup } from './types/portfolio';
import type { Skill } from './types/skills';

/**
 * Derives the portfolio Skills section from summary skills, experience
 * bullet tags, and project technologies. Only cataloged skills are grouped;
 * unmatched tags stay visible in their source fields but cannot be
 * categorized here. `groupOrder` is the catalog ordering (position); groups
 * missing from it sort last by name, mirroring the backend derivation.
 */
type PortfolioSkillContent = Pick<
  PortfolioContent,
  'summarySkills' | 'experience' | 'projects'
>;

function tagsOf<T>(
  list: readonly T[] | null | undefined,
  pick: (item: T) => readonly string[] | null | undefined,
): string[] {
  return (list ?? []).flatMap((item) => pick(item) ?? []);
}

function contentTags(content: PortfolioSkillContent): string[] {
  return [
    ...tagsOf(content.summarySkills, (tag) => [tag]),
    ...tagsOf(content.experience, (entry) =>
      (entry.bullets ?? []).flatMap((bullet) => bullet.skills ?? []),
    ),
    ...tagsOf(content.projects, (project) => project.technologies),
  ];
}

function collectCatalogTag(
  tag: string,
  catalogByKey: ReadonlyMap<string, Skill>,
  itemsByCategory: Map<string, Map<string, string>>,
): void {
  const key = skillNameKey(tag);
  if (key === '') return;
  const skill = catalogByKey.get(key);
  if (skill === undefined) return;
  const items = itemsByCategory.get(skill.group) ?? new Map<string, string>();
  if (!items.has(key)) items.set(key, skill.name);
  itemsByCategory.set(skill.group, items);
}

export function derivePortfolioSkillGroups(
  content: PortfolioSkillContent,
  catalog: readonly Skill[],
  groupOrder: readonly string[],
): SkillGroup[] {
  const catalogByKey = new Map(
    catalog.map((skill) => [skillNameKey(skill.name), skill] as const),
  );
  const itemsByCategory = new Map<string, Map<string, string>>();

  for (const tag of contentTags(content)) {
    collectCatalogTag(tag, catalogByKey, itemsByCategory);
  }

  const rank = (category: string) => {
    const index = groupOrder.indexOf(category);
    return index === -1 ? groupOrder.length : index;
  };
  return [...itemsByCategory.entries()]
    .filter(([, items]) => items.size > 0)
    .toSorted(([a], [b]) => {
      const rankDiff = rank(a) - rank(b);
      return rankDiff === 0 ? a.localeCompare(b) : rankDiff;
    })
    .map(([category, items]) => ({
      category,
      items: [...items.values()].toSorted((a, b) =>
        skillNameKey(a).localeCompare(skillNameKey(b)),
      ),
    }));
}
