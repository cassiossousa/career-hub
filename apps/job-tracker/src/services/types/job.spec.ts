import { isFilteredResult, JOB_FILTER_RESULTS } from './job';

describe('isFilteredResult', () => {
  it('is true exactly for the filtered_* results', () => {
    for (const result of JOB_FILTER_RESULTS) {
      expect(isFilteredResult(result)).toBe(result.startsWith('filtered_'));
    }
  });
});
