// @regression-guard: shared MSW helpers (ageInDays, or/orEmpty fallbacks, pageOf pagination clamps, 422 JSON) keep handler behavior stable.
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
    it('returns value when present, fallback for null/undefined', () => {
      expect(or('value', 'fallback')).toBe('value');
      expect(or(null, 'fallback')).toBe('fallback');
      expect(or(undefined, 'fallback')).toBe('fallback');
    });
  });

  describe('orEmpty', () => {
    it('returns the array or an empty array for null/undefined', () => {
      const arr = ['a', 'b'];
      expect(orEmpty(arr)).toEqual(arr);
      expect(orEmpty(null)).toEqual([]);
      expect(orEmpty(undefined)).toEqual([]);
    });
  });

  describe('pageOf', () => {
    const items = [1, 2, 3, 4, 5];

    it('returns everything with default limit and offset', () => {
      const result = pageOf(items, new URLSearchParams());
      expect(result.items).toEqual(items);
      expect(result.total).toBe(5);
    });

    it('honors limit and offset params', () => {
      expect(pageOf(items, new URLSearchParams('limit=2')).items).toEqual([
        1, 2,
      ]);
      expect(pageOf(items, new URLSearchParams('offset=2')).items).toEqual([
        3, 4, 5,
      ]);
      expect(
        pageOf(items, new URLSearchParams('limit=2&offset=1')).items,
      ).toEqual([2, 3]);
    });

    it('clamps limit and offset into range', () => {
      const big = Array.from({ length: 300 }, (_, i) => i);
      expect(pageOf(big, new URLSearchParams('limit=300')).items).toHaveLength(
        200,
      );
      expect(pageOf(items, new URLSearchParams('limit=0')).items).toEqual(
        items,
      );
      expect(pageOf(items, new URLSearchParams('offset=-5')).items).toEqual(
        items,
      );
    });
  });

  describe('unknownSkillGroupJson', () => {
    it('returns a 422 response with validation error', () => {
      const response = unknownSkillGroupJson('test_group');
      expect(response.status).toBe(422);
    });
  });
});
