import { paginationParams } from './pagination';

describe('paginationParams', () => {
  it('serializes limit and offset as query params', () => {
    expect(paginationParams(25, 50).toString()).toBe('limit=25&offset=50');
  });

  it('supports zero offset', () => {
    expect(paginationParams(10, 0).toString()).toBe('limit=10&offset=0');
  });
});
