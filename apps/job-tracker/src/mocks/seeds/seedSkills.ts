import type { Skill, SkillGroupDefinition } from '../../services/types/skills';
import { daysAgo, SKILL_REACT_NATIVE } from './seedShared';

/** @internal Skill-group names used by the seed fixtures; specs assert groupings through it. */
export const SEED_SKILL_GROUP_NAMES = [
  'frontend',
  'backend',
  'databases',
  'distributed',
  'cloud',
  'testing',
] as const;

export const seedSkillGroups: SkillGroupDefinition[] =
  SEED_SKILL_GROUP_NAMES.map((name, index) => ({
    name,
    position: index,
    skillCount: 0,
    createdAt: daysAgo(30),
    updatedAt: daysAgo(1),
  }));

type SeedSkillEntry = readonly [
  name: string,
  group: string,
  labels?: Skill['labels'],
];

const SEED_SKILL_ENTRIES: readonly SeedSkillEntry[] = [
  ['React', 'frontend', { en: 'React', 'pt-BR': 'React' }],
  ['TypeScript', 'frontend'],
  ['JavaScript', 'frontend'],
  ['Next.js', 'frontend'],
  [SKILL_REACT_NATIVE, 'frontend', { 'pt-BR': SKILL_REACT_NATIVE }],
  ['Svelte', 'frontend'],
  ['Node.js', 'backend', { 'pt-BR': 'Node.js' }],
  ['Python', 'backend'],
  ['Django', 'backend'],
  ['Java', 'backend'],
  ['PostgreSQL', 'databases', { en: 'PostgreSQL', 'pt-BR': 'PostgreSQL' }],
  ['MongoDB', 'databases'],
  ['Redis', 'databases'],
  ['Kafka', 'distributed'],
  ['GraphQL', 'distributed'],
  ['Docker', 'cloud'],
  ['Kubernetes', 'cloud'],
  ['AWS', 'cloud'],
  ['GCP', 'cloud'],
  ['CI/CD', 'cloud'],
  ['Cypress', 'testing'],
  ['Grafana', 'testing'],
  ['Jest', 'testing'],
  ['Pytest', 'testing'],
  ['Vitest', 'testing'],
];

export const seedSkills: Skill[] = SEED_SKILL_ENTRIES.map(
  ([name, group, labels], index) => ({
    id: index + 1,
    name,
    group,
    labels: labels ?? {},
    createdAt: daysAgo(30),
    updatedAt: daysAgo(1),
  }),
);

export const seedSkillGroupLabels = seedSkillGroups.map((group, index) => ({
  group: group.name,
  labels:
    index === 0
      ? { en: 'Frontend', 'pt-BR': 'Front-end' }
      : index === 5
        ? { 'pt-BR': 'Testes' }
        : {},
}));
