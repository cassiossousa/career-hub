import en from '../i18n/locales/en';
import ptBR from '../i18n/locales/pt-BR';
import { getAllEntries } from './content';
import {
  canonicalSkillName,
  collectSkillGroups,
  findSkillCategory,
  type SkillCategory,
  skills,
} from './skills';
import { mapContentToWorkRoles } from './work-experience/workModel';

const CATEGORIES = Object.keys(skills) as SkillCategory[];

const role = (
  entries: { category: SkillCategory; name: string }[],
): {
  bullets: { skills: { category: SkillCategory; name: string }[] }[];
} => ({ bullets: [{ skills: entries }] });

const skillItems = (
  groups: ReturnType<typeof collectSkillGroups>,
  category: SkillCategory,
): string[] | undefined =>
  groups.find((group) => group.category === category)?.items;

describe('findSkillCategory', () => {
  it('maps canonical skill names to their category', () => {
    expect(findSkillCategory('React')).toBe('frontend');
    expect(findSkillCategory('Node.js')).toBe('backend');
    expect(findSkillCategory('PostgreSQL')).toBe('databases');
    expect(findSkillCategory('Kafka')).toBe('distributed');
    expect(findSkillCategory('Docker')).toBe('cloud');
    expect(findSkillCategory('Jest')).toBe('testing');
  });

  it('maps extra aliases to their category', () => {
    expect(findSkillCategory('Svelte')).toBe('frontend');
    expect(findSkillCategory('Scala')).toBe('backend');
    expect(findSkillCategory('Play Framework')).toBe('backend');
  });

  it('returns undefined for unknown or differently-cased names', () => {
    expect(findSkillCategory('NotARealSkill')).toBeUndefined();
    expect(findSkillCategory('react')).toBeUndefined();
    expect(findSkillCategory('')).toBeUndefined();
  });

  it('resolves every listed skill name back to its own category', () => {
    for (const category of CATEGORIES) {
      for (const name of skills[category]) {
        expect(findSkillCategory(name)).toBe(category);
      }
    }
  });
});

describe('canonicalSkillName', () => {
  it('maps aliases to their canonical display name', () => {
    expect(canonicalSkillName('Tailwind CSS')).toBe('Tailwind');
    expect(canonicalSkillName('Tailwind')).toBe('Tailwind');
    expect(canonicalSkillName('Vite')).toBe('Vite');
  });
});

describe('collectSkillGroups', () => {
  it('returns every category with empty items when nothing is mentioned', () => {
    const groups = collectSkillGroups([]);

    expect(groups.map((group) => group.category)).toEqual(CATEGORIES);
    expect(groups.every((group) => group.items.length === 0)).toBe(true);
  });

  it('groups bullet skills by category, deduped and sorted', () => {
    const groups = collectSkillGroups([
      role([
        { category: 'frontend', name: 'Preact' },
        { category: 'frontend', name: 'React' },
        { category: 'backend', name: 'Preact' },
      ]),
      role([{ category: 'frontend', name: 'Preact' }]),
    ]);

    expect(skillItems(groups, 'frontend')).toEqual(['Preact', 'React']);
    expect(skillItems(groups, 'backend')).toEqual(['Preact']);
  });

  it('collects project technologies into their resolved category', () => {
    const groups = collectSkillGroups(
      [],
      [
        { technologies: ['Vite', 'Tailwind CSS', 'Python'] },
        { technologies: ['Vite'] },
        {},
      ],
    );

    expect(skillItems(groups, 'frontend')).toEqual(['Tailwind', 'Vite']);
    expect(skillItems(groups, 'backend')).toEqual(['Python']);
  });

  it('merges role and project mentions without duplicates', () => {
    const groups = collectSkillGroups(
      [role([{ category: 'frontend', name: 'React' }])],
      [{ technologies: ['React', 'TypeScript'] }],
    );

    expect(skillItems(groups, 'frontend')).toEqual(['React', 'TypeScript']);
  });

  it('warns and skips project technologies outside the vocabulary', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const groups = collectSkillGroups(
        [],
        [{ technologies: ['NotARealSkill', 'Vite'] }],
      );

      expect(skillItems(groups, 'frontend')).toEqual(['Vite']);
      expect(warn).toHaveBeenCalledWith(
        'Unknown project technology "NotARealSkill"',
      );
    } finally {
      warn.mockRestore();
    }
  });
});

describe('committed project content', () => {
  it('every project technology resolves to a known skill', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const entries = getAllEntries('projects', 'en');

      expect(entries.length).toBeGreaterThan(0);
      const unresolved = entries.flatMap((entry) => {
        const frontmatter: unknown = entry.frontmatter;
        if (
          typeof frontmatter !== 'object' ||
          frontmatter === null ||
          !('technologies' in frontmatter) ||
          !Array.isArray(frontmatter.technologies)
        ) {
          return [];
        }
        return frontmatter.technologies.filter(
          (technology: unknown): technology is string =>
            typeof technology === 'string' &&
            findSkillCategory(canonicalSkillName(technology)) === undefined,
        );
      });
      expect(unresolved).toEqual([]);
      expect(warn).not.toHaveBeenCalledWith(
        expect.stringContaining('Unknown project technology'),
      );
    } finally {
      warn.mockRestore();
    }
  });
});

describe('committed work-experience content', () => {
  it.each([
    ['en', en],
    ['pt-BR', ptBR],
  ] as const)(
    'every skills tag in %s content resolves to a known skill',
    (locale, dictionary) => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const entries = getAllEntries('work-experience', locale);
        const roles = mapContentToWorkRoles(entries, dictionary, locale);

        expect(roles.length).toBeGreaterThan(0);
        expect(warn).not.toHaveBeenCalledWith(
          expect.stringContaining('Unknown skill'),
        );
      } finally {
        warn.mockRestore();
      }
    },
  );
});
