import { webOrigins } from './webOrigins';

describe('webOrigins', () => {
  const original = process.env.ALMOST_APPLY_WEB_ORIGINS;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.ALMOST_APPLY_WEB_ORIGINS;
    } else {
      process.env.ALMOST_APPLY_WEB_ORIGINS = original;
    }
  });

  it('defaults to the local job-tracker dev origin', () => {
    delete process.env.ALMOST_APPLY_WEB_ORIGINS;
    expect(webOrigins()).toEqual(['http://localhost:5174/*']);
  });

  it('splits, trims, and strips trailing slashes per origin', () => {
    process.env.ALMOST_APPLY_WEB_ORIGINS =
      ' https://app.example.com/ , http://localhost:5174// , ';
    expect(webOrigins()).toEqual([
      'https://app.example.com/*',
      'http://localhost:5174/*',
    ]);
  });
});
