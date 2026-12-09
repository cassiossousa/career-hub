import type { Skill, SkillGroupDefinition } from '../../services/types/skills';
import { daysAgo, SKILL_REACT_NATIVE } from './seedShared';

/** @public - exported for specs/e2e; used internally. */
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

const SEED_SKILL_ENTRIES: readonly (readonly [string, string])[] = [
  ['React', 'frontend'],
  ['TypeScript', 'frontend'],
  ['JavaScript', 'frontend'],
  ['Angular', 'frontend'],
  ['Next.js', 'frontend'],
  [SKILL_REACT_NATIVE, 'frontend'],
  ['Material UI', 'frontend'],
  ['Styled Components', 'frontend'],
  ['Svelte', 'frontend'],
  ['ExtJS', 'frontend'],
  ['Node.js', 'backend'],
  ['Python', 'backend'],
  ['Django', 'backend'],
  ['Flask', 'backend'],
  ['Pyramid', 'backend'],
  ['Ruby on Rails', 'backend'],
  ['Java', 'backend'],
  ['Spring Boot', 'backend'],
  ['Scala', 'backend'],
  ['Play Framework', 'backend'],
  ['PostgreSQL', 'databases'],
  ['MongoDB', 'databases'],
  ['Redis', 'databases'],
  ['DynamoDB', 'databases'],
  ['Elasticsearch', 'databases'],
  ['Kafka', 'distributed'],
  ['RabbitMQ', 'distributed'],
  ['GraphQL', 'distributed'],
  ['Docker', 'cloud'],
  ['Kubernetes', 'cloud'],
  ['AWS', 'cloud'],
  ['GCP', 'cloud'],
  ['Heroku', 'cloud'],
  ['CI/CD', 'cloud'],
  ['Cypress', 'testing'],
  ['Datadog', 'testing'],
  ['Grafana', 'testing'],
  ['Jest', 'testing'],
  ['Kibana', 'testing'],
  ['Mocha', 'testing'],
  ['Pytest', 'testing'],
  ['Sentry', 'testing'],
  ['Vitest', 'testing'],
];

const SEED_SKILL_LABELS: Readonly<Record<number, Record<string, string>>> = {
  1: { en: 'React', 'pt-BR': 'React' },
  6: { 'pt-BR': SKILL_REACT_NATIVE },
  11: { 'pt-BR': 'Node.js' },
  20: { en: 'PostgreSQL', 'pt-BR': 'PostgreSQL' },
};

export const seedSkills: Skill[] = SEED_SKILL_ENTRIES.map(
  ([name, group], index) => ({
    id: index + 1,
    name,
    group,
    labels: SEED_SKILL_LABELS[index + 1] ?? {},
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
