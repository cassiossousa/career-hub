import {
  createMonthYearFormat,
  formatOptionalPeriod,
  formatPeriod,
} from './resumePreview';

describe('resumePreview period helpers', () => {
  describe('createMonthYearFormat', () => {
    it('formats valid month-year strings', () => {
      const formatter = createMonthYearFormat('en');
      expect(formatter('2024-03')).toContain('Mar');
      expect(formatter('2024-03')).toContain('2024');
    });

    it('returns null for invalid month-year strings', () => {
      const formatter = createMonthYearFormat('en');
      expect(formatter('invalid')).toBeNull();
      expect(formatter('2024-13')).toBeNull(); // Invalid month
      expect(formatter('2024-00')).toBeNull(); // Invalid month
    });

    it('returns null for malformed strings', () => {
      const formatter = createMonthYearFormat('en');
      expect(formatter('')).toBeNull();
      expect(formatter('2024')).toBeNull();
      expect(formatter('mar-2024')).toBeNull();
    });
  });

  describe('formatPeriod', () => {
    const formatMonthYear = createMonthYearFormat('en');

    it('formats period with start and end', () => {
      const result = formatPeriod('2024-01', '2024-06', false, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).toContain('2024');
    });

    it('formats period with start and null end (present)', () => {
      const result = formatPeriod('2024-01', null, true, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).toContain('Present');
    });

    it('formats period with start and null end (no present flag)', () => {
      const result = formatPeriod('2024-01', null, null, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).toContain('Present');
    });

    it('omits present label when present is explicitly false', () => {
      const result = formatPeriod('2024-01', null, false, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).not.toContain('Present');
    });

    it('handles empty start string', () => {
      const result = formatPeriod('', '2024-06', false, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).toContain('2024');
      expect(result).not.toContain(' - ');
    });

    it('handles invalid date strings', () => {
      const result = formatPeriod('invalid', '2024-06', false, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).toContain('invalid');
    });

    it('falls back to the raw end when it cannot be formatted', () => {
      const result = formatPeriod('2024-01', 'invalid', false, {
        formatMonthYear,
        presentLabel: 'Present',
      });
      expect(result).toContain('invalid');
    });
  });
});

describe('resumePreview optional period helpers', () => {
  describe('formatOptionalPeriod', () => {
    const formatMonthYear = createMonthYearFormat('en');

    it('formats period with both start and end', () => {
      const result = formatOptionalPeriod(
        '2024-01',
        '2024-06',
        formatMonthYear,
      );
      expect(result).toBeDefined();
      expect(result).toContain('2024');
    });

    it('formats period with only start', () => {
      const result = formatOptionalPeriod('2024-01', null, formatMonthYear);
      expect(result).toBeDefined();
      expect(result).toContain('2024');
    });

    it('formats period with only end', () => {
      const result = formatOptionalPeriod(null, '2024-06', formatMonthYear);
      expect(result).toBeDefined();
      expect(result).toContain('2024');
    });

    it('returns undefined when both are null', () => {
      const result = formatOptionalPeriod(null, null, formatMonthYear);
      expect(result).toBeUndefined();
    });

    it('returns undefined when both are undefined', () => {
      const result = formatOptionalPeriod(
        undefined,
        undefined,
        formatMonthYear,
      );
      expect(result).toBeUndefined();
    });

    it('handles invalid date strings', () => {
      const result = formatOptionalPeriod(
        'invalid',
        '2024-06',
        formatMonthYear,
      );
      expect(result).toBeDefined();
      expect(result).toContain('invalid');
    });

    it('falls back to the raw end when it cannot be formatted', () => {
      const result = formatOptionalPeriod(
        '2024-01',
        'invalid',
        formatMonthYear,
      );
      expect(result).toBeDefined();
      expect(result).toContain('invalid');
    });
  });
});
