/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport } from '../api/types';
import type { FillPermit } from '../boards/boundary';
import {
  type FormField,
  installDomSpecLifecycle,
  makeActiveFill,
  testGrant,
} from '../testkit/specHelpers';
import * as fieldActions from './actions';
import { fillFields } from './answers';
import type { DomField } from './fields';

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
jest.mock('./actions', () => {
  const actual = jest.requireActual<typeof fieldActions>('./actions');
  return { ...actual, fillField: jest.fn(actual.fillField) };
});
// jscpd:ignore-end

const fillFieldMock = fieldActions.fillField as jest.MockedFunction<
  typeof fieldActions.fillField
>;

installDomSpecLifecycle();

function textField(label: string, key = ''): DomField {
  const input = document.createElement('input');
  input.type = 'text';
  document.body.appendChild(input);
  return { element: input, kind: 'text', label, key };
}

async function runFill(
  field: DomField,
  active: ActiveFill,
  grant = testGrant(),
): Promise<{ filled: FillFieldReport[]; missed: FillFieldReport[] }> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];
  await fillFields([field], { active, grant, filled, missed });
  return { filled, missed };
}

function activeFor(opts: {
  slots?: Record<string, string>;
  formFields?: FormField[];
  proposedAnswers?: ActiveFill['plan']['run']['proposedAnswers'];
}): ActiveFill {
  return makeActiveFill({
    runId: 1,
    provider: 'solides',
    applyUrl: 'https://x',
    ...opts,
  });
}

describe('fillFields', () => {
  it('fills a field whose label matches a canonical slot', async () => {
    const field = textField('E-mail');
    const { filled, missed } = await runFill(
      field,
      activeFor({ slots: { email: 'a@b.c' } }),
    );
    expect((field.element as HTMLInputElement).value).toBe('a@b.c');
    expect(filled).toEqual([{ key: 'E-mail', label: 'E-mail' }]);
    expect(missed).toEqual([]);
  });

  it('reports missed when no slot or proposed answer matches', async () => {
    const field = textField('Favorite pizza topping');
    const { filled, missed } = await runFill(field, activeFor({}));
    expect(filled).toEqual([]);
    expect(missed).toEqual([
      {
        key: 'Favorite pizza topping',
        label: 'Favorite pizza topping',
        reason: 'no matching answer',
      },
    ]);
  });

  it('falls back to proposed answers matched on normalized label', async () => {
    const field = textField('Full Name');
    const { missed } = await runFill(
      field,
      activeFor({
        formFields: [
          {
            key: 'fullname',
            label: 'Full name',
            kind: 'text',
            required: false,
            options: [],
            section: null,
          },
        ],
        proposedAnswers: {
          fullname: {
            value: 'Fixture Person',
            source: 'profile',
            confidence: 0.9,
          },
        },
      }),
    );
    expect((field.element as HTMLInputElement).value).toBe('Fixture Person');
    expect(missed).toEqual([]);
  });

  it('skips fields identified as the submit boundary', async () => {
    const input = document.createElement('input');
    input.setAttribute('aria-label', 'Submit application');
    document.body.appendChild(input);
    const field: DomField = {
      element: input,
      kind: 'text',
      label: 'Submit application',
      key: '',
    };
    const { filled, missed } = await runFill(
      field,
      activeFor({ slots: { email: 'a@b.c' } }),
      testGrant({ labelPattern: 'submit' }),
    );
    expect(filled).toEqual([]);
    expect(missed).toEqual([
      {
        key: 'Submit application',
        label: 'Submit application',
        reason: 'submit boundary',
      },
    ]);
    expect(input.value).toBe('');
  });

  it('reports no fill authorization when the permit is forged', async () => {
    const field = textField('E-mail');
    const { missed } = await runFill(
      field,
      activeFor({ slots: { email: 'a@b.c' } }),
      {
        permit: { siteId: 'spec' } as FillPermit,
        spec: { labelPattern: 'aa-none' },
      },
    );
    expect((field.element as HTMLInputElement).value).toBe('');
    expect(missed[0]?.reason).toBe('no fill authorization');
  });

  it('reports fill error when the DOM write fails', async () => {
    const field = textField('E-mail');
    fillFieldMock.mockResolvedValueOnce('failed');
    const { missed } = await runFill(
      field,
      activeFor({ slots: { email: 'a@b.c' } }),
    );
    expect(missed).toEqual([
      { key: 'E-mail', label: 'E-mail', reason: 'fill error' },
    ]);
  });
});

describe('fillFields - option groups', () => {
  it('reports a radio group as missed when no option matches the answer', async () => {
    document.body.innerHTML = `
      <fieldset>
        <legend>E-mail</legend>
        <label><input type="radio" name="contact-pref" value="Sim" />Sim</label>
        <label><input type="radio" name="contact-pref" value="Não" />Não</label>
      </fieldset>`;
    const radios = Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    );
    const fields: DomField[] = radios.map((element, index) => ({
      element,
      kind: 'radio',
      label: index === 0 ? 'Sim' : 'Não',
      key: '',
    }));
    const filled: FillFieldReport[] = [];
    const missed: FillFieldReport[] = [];
    await fillFields(fields, {
      active: activeFor({ slots: { email: 'zzz-no-match' } }),
      grant: testGrant(),
      filled,
      missed,
    });
    expect(filled).toEqual([]);
    expect(missed).toEqual([
      {
        key: 'contact-pref',
        label: 'E-mail',
        reason: 'could not match control',
      },
    ]);
    expect(radios.every((radio) => !radio.checked)).toBe(true);
  });
});
