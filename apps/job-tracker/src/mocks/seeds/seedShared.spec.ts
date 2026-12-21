import {
  applyField,
  fileField,
  selectField,
  textareaField,
  textField,
} from './seedShared';

describe('seedShared apply-field shorthands', () => {
  it('applyField defaults options to [] and required to false', () => {
    expect(
      applyField({
        key: 'captcha',
        kind: 'unknown',
        label: 'Security check',
        section: null,
      }),
    ).toEqual({
      key: 'captcha',
      kind: 'unknown',
      label: 'Security check',
      options: [],
      required: false,
      section: null,
    });
  });

  it('textField maps to a text field with required defaulting to false', () => {
    expect(textField('full_name', 'Full name', 'Personal')).toEqual({
      key: 'full_name',
      kind: 'text',
      label: 'Full name',
      options: [],
      required: false,
      section: 'Personal',
    });
    expect(textField('email', 'Email', null, true).required).toBe(true);
  });

  it('selectField carries options and defaults required to false', () => {
    const field = selectField('auth', 'Authorized?', 'Eligibility', {
      options: ['Yes', 'No'],
    });
    expect(field).toMatchObject({
      kind: 'select',
      options: ['Yes', 'No'],
      required: false,
    });
    expect(
      selectField('auth', 'Authorized?', 'Eligibility', {
        options: ['Yes', 'No'],
        required: true,
      }).required,
    ).toBe(true);
  });

  it('fileField maps to a file field with required defaulting to false', () => {
    expect(fileField('resume', 'Resume', 'Attachments')).toMatchObject({
      kind: 'file',
      required: false,
    });
    expect(fileField('cv', 'CV', null, true).required).toBe(true);
  });

  it('textareaField maps to a textarea field with required defaulting to false', () => {
    expect(textareaField('why', 'Why us?', 'Questions')).toMatchObject({
      kind: 'textarea',
      required: false,
    });
    expect(textareaField('notes', 'Notes', null, true).required).toBe(true);
  });
});
