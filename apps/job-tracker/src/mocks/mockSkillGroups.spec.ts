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

    it('returns null when group is null', () => {
      const result = applySkillGroupChange(mockSkill, null);
      expect(result).toBeNull();
    });

    it('returns null when group is undefined', () => {
      const result = applySkillGroupChange(mockSkill, undefined);
      expect(result).toBeNull();
    });

    it('returns error response for unknown group', () => {
      const result = applySkillGroupChange(mockSkill, 'unknown_group');
      expect(result).not.toBeNull();
      if (result !== null) {
        expect(result.status).toBe(422);
      }
    });

    it('updates skill group when group exists', () => {
      const result = applySkillGroupChange(mockSkill, 'backend');
      expect(result).toBeNull();
      expect(mockSkill.group).toBe('backend');
    });
  });
});
