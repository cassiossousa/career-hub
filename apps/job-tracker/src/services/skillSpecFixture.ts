import type { Skill } from './types/skills';

export function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: 1,
    name: 'React',
    group: 'frontend',
    labels: {},
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}
