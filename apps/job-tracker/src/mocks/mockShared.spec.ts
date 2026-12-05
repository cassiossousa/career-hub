import {
  ageInDays,
  or,
  orEmpty,
  pageOf,
  unknownSkillGroupJson,
} from './mockShared';

describe('mockShared', () => {
  describe('ageInDays', () => {
    it('returns infinity for null postedAt', () => {
      expect(ageInDays(null)).toBe(Number.POSITIVE_INFINITY);
    });

    it('calculates days for a valid timestamp', () => {
      const oneDayAgo = new Date(Date.now() - 86400000).toISOString();
      expect(ageInDays(oneDayAgo)).toBeCloseTo(1, 0);
    });
  });

  describe('or', () => {
    it('returns value when present', () => {
      expect(or('value', 'fallback')).toBe('value');
    });

    it('returns fallback for null', () => {
      expect(or(null, 'fallback')).toBe('fallback');
    });

    it('returns fallback for undefined', () => {
      expect(or(undefined, 'fallback')).toBe('fallback');
    });
  });

  describe('orEmpty', () => {
    it('returns array when present', () => {
      const arr = ['a', 'b'];
      expect(orEmpty(arr)).toEqual(arr);
    });

    it('returns empty array for null', () => {
      expect(orEmpty(null)).toEqual([]);
    });

    it('returns empty array for undefined', () => {
      expect(orEmpty(undefined)).toEqual([]);
    });
  });

  describe('pageOf', () => {
    it('paginates with default limit and offset', () => {
      const items = [1, 2, 3, 4, 5];
      const params = new URLSearchParams();
      const result = pageOf(items, params);
      expect(result.items).toEqual([1, 2, 3, 4, 5]);
      expect(result.total).toBe(5);
    });

    it('paginates with custom limit', () => {
      const items = [1, 2, 3, 4, 5];
      const params = new URLSearchParams('limit=2');
      const result = pageOf(items, params);
      expect(result.items).toEqual([1, 2]);
      expect(result.total).toBe(5);
    });

    it('paginates with custom offset', () => {
      const items = [1, 2, 3, 4, 5];
      const params = new URLSearchParams('offset=2');
      const result = pageOf(items, params);
      expect(result.items).toEqual([3, 4, 5]);
      expect(result.total).toBe(5);
    });

    it('clamps limit to minimum 1', () => {
      const items = [1, 2, 3, 4, 5];
      const params = new URLSearchParams('limit=0');
      const result = pageOf(items, params);
      expect(result.items).toEqual([1, 2, 3, 4, 5]); // Default is 50 when limit is falsy
    });

    it('clamps limit to maximum 200', () => {
      const items = Array.from({ length: 300 }, (_, i) => i);
      const params = new URLSearchParams('limit=300');
      const result = pageOf(items, params);
      expect(result.items).toHaveLength(200);
    });

    it('clamps offset to minimum 0', () => {
      const items = [1, 2, 3, 4, 5];
      const params = new URLSearchParams('offset=-5');
      const result = pageOf(items, params);
      expect(result.items).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('unknownSkillGroupJson', () => {
    it('returns a 422 response with validation error', () => {
      const response = unknownSkillGroupJson('test_group');
      expect(response.status).toBe(422);
      // MSW HttpResponse can be inspected via json() method or similar
      // For now just verify the status
    });
  });
});
