// @regression-guard: applySkillGroupChange no-ops on nullish groups, 422s on unknown groups, and reassigns skills to existing groups.
import type { Skill } from '../services/types/skills';
import { applySkillGroupChange } from './mockSkillGroups';
import { resetMockData } from './mockState';

describe('mockSkillGroups', () => {
  beforeEach(() => {
    resetMockData();
  });

  describe('applySkillGroupChange', () => {
    const mockSkill: Skill = {
      id: 1,
      name: 'React',
      group: 'frontend',
      labels: {},
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    };

    it('returns null when group is null or undefined', () => {
      expect(applySkillGroupChange(mockSkill, null)).toBeNull();
      expect(applySkillGroupChange(mockSkill, undefined)).toBeNull();
    });

    it('returns a 422 response for an unknown group', () => {
      expect(applySkillGroupChange(mockSkill, 'unknown_group')?.status).toBe(
        422,
      );
    });

    it('updates the skill group when the group exists', () => {
      expect(applySkillGroupChange(mockSkill, 'backend')).toBeNull();
      expect(mockSkill.group).toBe('backend');
    });
  });
});
