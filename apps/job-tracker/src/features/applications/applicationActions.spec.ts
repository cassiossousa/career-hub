import { makeApplication } from '../../test/fixtures';
import { buildAdvanceUpdate } from './applicationActions';

const makeApp = makeApplication;
const TODAY = '2024-02-01';

describe('buildAdvanceUpdate', () => {
  it('returns null when the status is unchanged', () => {
    expect(
      buildAdvanceUpdate(makeApp(), 'applied', { today: TODAY }),
    ).toBeNull();
  });

  it('stamps appliedAt when advancing saved to applied', () => {
    const app = makeApp({ status: 'saved', appliedAt: null });
    expect(buildAdvanceUpdate(app, 'applied', { today: TODAY })).toEqual({
      status: 'applied',
      appliedAt: TODAY,
    });
  });

  it('keeps an existing appliedAt when advancing to applied', () => {
    const app = makeApp({ status: 'saved', appliedAt: '2024-01-15' });
    expect(buildAdvanceUpdate(app, 'applied', { today: TODAY })).toEqual({
      status: 'applied',
    });
  });

  it('does not add appliedAt for non-applied targets', () => {
    const app = makeApp({ status: 'saved', appliedAt: null });
    expect(buildAdvanceUpdate(app, 'screening', { today: TODAY })).toEqual({
      status: 'screening',
    });
  });

  it('appends a dated reason note when rejecting', () => {
    const app = makeApp({ status: 'interview', notes: 'Call scheduled' });
    expect(
      buildAdvanceUpdate(app, 'rejected', {
        reason: '  Not a fit  ',
        today: TODAY,
      }),
    ).toEqual({
      status: 'rejected',
      notes: 'Call scheduled\n[2024-02-01] Not a fit',
    });
  });

  it('creates a note when rejecting with no prior notes', () => {
    const app = makeApp({ status: 'offer' });
    expect(
      buildAdvanceUpdate(app, 'rejected', {
        reason: 'Salary mismatch',
        today: TODAY,
      })?.notes,
    ).toBe('[2024-02-01] Salary mismatch');
  });

  it('leaves notes untouched for terminal targets without a reason', () => {
    const app = makeApp({ status: 'interview', notes: 'Keep me' });
    expect(buildAdvanceUpdate(app, 'withdrawn', { today: TODAY })).toEqual({
      status: 'withdrawn',
      notes: 'Keep me',
    });
  });

  it('ignores blank reasons', () => {
    const app = makeApp({ status: 'interview', notes: 'Keep me' });
    expect(
      buildAdvanceUpdate(app, 'rejected', {
        reason: '   ',
        today: TODAY,
      }),
    ).toEqual({ status: 'rejected', notes: 'Keep me' });
  });
});
