import { makeActiveFill, makeFormField } from './specHelpers';

describe('makeFormField', () => {
  it('returns the default field shape', () => {
    expect(makeFormField()).toEqual({
      key: 'field',
      label: 'Field',
      kind: 'text',
      required: false,
      options: [],
      section: null,
    });
  });

  it('merges overrides over the defaults', () => {
    const field = makeFormField({
      key: 'email',
      kind: 'date',
      required: true,
    });
    expect(field.key).toBe('email');
    expect(field.kind).toBe('date');
    expect(field.required).toBe(true);
    expect(field.label).toBe('Field');
  });
});

describe('makeActiveFill', () => {
  it('builds an ActiveFill with the run embedded in the plan', () => {
    const fill = makeActiveFill({
      runId: 7,
      provider: 'solides',
      applyUrl: 'https://example.com/apply',
      slots: { email: 'a@b.c' },
    });
    expect(fill.runId).toBe(7);
    expect(fill.plan.applyUrl).toBe('https://example.com/apply');
    expect(fill.plan.slots).toEqual({ email: 'a@b.c' });
    expect(fill.plan.run.id).toBe(7);
    expect(fill.plan.run.provider).toBe('solides');
    expect(fill.plan.run.formFields).toEqual([]);
  });

  it('defaults slots, formFields and proposedAnswers to empty', () => {
    const fill = makeActiveFill({
      runId: 1,
      provider: 'p',
      applyUrl: 'u',
    });
    expect(fill.plan.slots).toEqual({});
    expect(fill.plan.run.proposedAnswers).toEqual({});
  });
});
