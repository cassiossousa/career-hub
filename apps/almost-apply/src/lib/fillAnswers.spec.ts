/** @jest-environment jsdom */

import {
  type FormField,
  installDomSpecLifecycle,
  makeActiveFill,
} from '../specHelpers';
import type { ActiveFill } from './api';
import type { DomField } from './domFields';
import { fillFields } from './fillAnswers';
import type { FillFieldReport } from './types';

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
): Promise<{ filled: FillFieldReport[]; missed: FillFieldReport[] }> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];
  await fillFields([field], active, filled, missed);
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
});
