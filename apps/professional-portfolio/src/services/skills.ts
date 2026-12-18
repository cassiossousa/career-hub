import type { Translation } from '../types/i18n';

export type SkillCategory = keyof Omit<Translation['skills'], 'title'>;

/** @internal Skill names grouped by category (i18n resume content model); the spec asserts the model through it. */
export const skills: Record<SkillCategory, string[]> = {
  frontend: [
    'React',
    'TypeScript',
    'JavaScript',
    'Angular',
    'Next.js',
    'React Native',
    'Material UI',
    'Styled Components',
    'Mantine',
    'Vite',
    'Zustand',
    'Redux Toolkit',
    'Tailwind',
    'QRCode',
    'WXT',
    'Vue 3',
  ],

  backend: [
    'Node.js',
    'Python',
    'Django',
    'Flask',
    'Pyramid',
    'Ruby on Rails',
    'Java',
    'Spring Boot',
    'NestJS',
    'FastAPI',
    'npm',
    'C#',
    '.NET',
    'Fastify',
  ],

  databaseSystems: [
    'PostgreSQL',
    'MySQL',
    'MongoDB',
    'Redis',
    'DynamoDB',
    'Elasticsearch',
    'SQLAlchemy',
    'Alembic',
    'SQLite',
  ],

  distributed: ['Kafka', 'RabbitMQ', 'GraphQL'],

  cloud: ['Docker', 'Kubernetes', 'AWS', 'GCP', 'Heroku', 'CI/CD'],

  testing: [
    'Cypress',
    'Datadog',
    'Grafana',
    'Jest',
    'Kibana',
    'Mocha',
    'Pytest',
    'Sentry',
    'Vitest',
    'ESLint',
    'Prettier',
  ],

  aiTools: ['Cursor', 'Claude', 'GitHub Copilot', 'ChatGPT'],
};

const extraSkillCategories: Record<string, SkillCategory> = {
  Svelte: 'frontend',
  ExtJS: 'frontend',
  Scala: 'backend',
  'Play Framework': 'backend',
  Spring: 'backend',
  Hibernate: 'backend',
  Kotlin: 'backend',
  'Django REST Framework': 'backend',
};

const skillNameAliases: Record<string, string> = {
  'Tailwind CSS': 'Tailwind',
  TailwindCSS: 'Tailwind',
  pytest: 'Pytest',
};

const skillCategoryByName = new Map<string, SkillCategory>([
  ...Object.entries(extraSkillCategories),
  // HTML5/CSS3 end in digits: as object keys they trip no-number-suffix,
  // and quoting them trips the quote-props style gates - tuples avoid both.
  ['HTML5', 'frontend'],
  ['CSS3', 'frontend'],
  ...(Object.entries(skills) as [SkillCategory, string[]][]).flatMap(
    ([category, names]) => names.map((name) => [name, category] as const),
  ),
]);

export function canonicalSkillName(name: string): string {
  return skillNameAliases[name] ?? name;
}

export function findSkillCategory(name: string): SkillCategory | undefined {
  return skillCategoryByName.get(name);
}

export interface SkillGroup {
  category: SkillCategory;
  items: string[];
}

interface RoleWithBulletSkills {
  bullets: readonly {
    skills: readonly { category: SkillCategory; name: string }[];
  }[];
}

interface ProjectWithTechnologies {
  technologies?: readonly string[] | undefined;
}

function skillSortKey(name: string): string {
  return name.trim().toLowerCase();
}

type MentionedSkillSink = (category: SkillCategory, name: string) => void;

function collectRoleSkills(
  roles: readonly RoleWithBulletSkills[],
  addMentionedSkill: MentionedSkillSink,
): void {
  for (const role of roles) {
    for (const bullet of role.bullets) {
      for (const skill of bullet.skills) {
        addMentionedSkill(skill.category, skill.name);
      }
    }
  }
}

function collectProjectSkills(
  projects: readonly ProjectWithTechnologies[],
  addMentionedSkill: MentionedSkillSink,
): void {
  for (const project of projects) {
    for (const technology of project.technologies ?? []) {
      const name = canonicalSkillName(technology);
      const category = findSkillCategory(name);
      if (!category) {
        console.warn(`Unknown project technology "${technology}"`);
        continue;
      }
      addMentionedSkill(category, name);
    }
  }
}

export function collectSkillGroups(
  roles: readonly RoleWithBulletSkills[],
  projects: readonly ProjectWithTechnologies[] = [],
): SkillGroup[] {
  const mentioned = new Map<SkillCategory, Map<string, string>>();

  const addMentionedSkill: MentionedSkillSink = (category, name) => {
    const items = mentioned.get(category) ?? new Map<string, string>();
    const key = skillSortKey(name);
    if (!items.has(key)) {
      items.set(key, name);
      mentioned.set(category, items);
    }
  };

  collectRoleSkills(roles, addMentionedSkill);
  collectProjectSkills(projects, addMentionedSkill);

  return (Object.keys(skills) as SkillCategory[]).map<SkillGroup>(
    (category) => ({
      category,
      items: [...(mentioned.get(category)?.values() ?? [])].toSorted((a, b) => {
        const keyA = skillSortKey(a);
        const keyB = skillSortKey(b);
        if (keyA === keyB) return 0;
        return keyA < keyB ? -1 : 1;
      }),
    }),
  );
}
