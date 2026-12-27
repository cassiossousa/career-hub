/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { type FillPermit, issueFillPermit } from '../boards/boundary';
import { installDomSpecLifecycle } from '../testkit/specHelpers';
import { FILL_OUTCOMES, type FillOutcome, fillField } from './actions';
import type { DomField } from './fields';
import { extractFields } from './fields';

const PERMIT = issueFillPermit('spec');

function fill(field: DomField, value: string) {
  return fillField(field, value, PERMIT);
}

function fieldOf(element: HTMLElement, label = ''): DomField {
  return { element, kind: 'text', label, key: '' };
}

function recordInputChangeEvents(input: HTMLInputElement): string[] {
  const seen: string[] = [];
  input.addEventListener('input', () => seen.push('input'));
  input.addEventListener('change', () => seen.push('change'));
  return seen;
}

installDomSpecLifecycle();

describe('fillField - text-like inputs', () => {
  it('sets a text input via the native setter and fires input+change', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const seen = recordInputChangeEvents(input);

    expect(await fill(fieldOf(input), 'hello')).toBe('filled');
    expect(input.value).toBe('hello');
    expect(seen).toEqual(['input', 'change']);
  });

  it('returns filled without rewriting when the value already matches', async () => {
    const input = document.createElement('input');
    input.value = 'same';
    const seen = recordInputChangeEvents(input);

    expect(await fill(fieldOf(input), 'same')).toBe('filled');
    expect(input.value).toBe('same');
    expect(seen).toEqual([]);
  });
});

describe('fillField - checkbox and radio', () => {
  it.each([
    ['sim', true],
    ['yes', true],
    ['1', true],
    ['correct', true],
    ['não', false],
    ['no', false],
    ['', false],
  ])('maps checkbox value %j to checked=%s', async (value, checked) => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    expect(await fill(fieldOf(input), value)).toBe('filled');
    expect(input.checked).toBe(checked);
  });

  it('checks a radio only when its value or label matches the answer', async () => {
    const yes = document.createElement('input');
    yes.type = 'radio';
    yes.value = 'Sim';
    const field = fieldOf(yes, 'Autorizado a trabalhar?');

    expect(await fill(field, 'sim')).toBe('filled');
    expect(yes.checked).toBe(true);

    const other = document.createElement('input');
    other.type = 'radio';
    other.value = 'Não';
    const otherField = fieldOf(other, 'Autorizado a trabalhar?');
    expect(await fill(otherField, 'sim')).toBe('skipped');
    expect(other.checked).toBe(false);
  });
});

describe('fillField - select, file and contenteditable', () => {
  it('selects an option by exact then partial normalized match', async () => {
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="br">Brasil</option><option value="pt">Portugal</option>';

    expect(await fill(fieldOf(select), 'brasil')).toBe('filled');
    expect(select.value).toBe('br');

    const secondSelect = document.createElement('select');
    secondSelect.innerHTML = '<option value="x">São Paulo</option>';
    expect(await fill(fieldOf(secondSelect), 'paulo')).toBe('filled');
    expect(secondSelect.value).toBe('x');
  });

  it('falls back to token-overlap matching for gender-style options', async () => {
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="cis">Cisgênero</option>' +
      '<option value="trans">Transgênero</option>' +
      '<option value="nb">Não binário</option>';
    expect(await fill(fieldOf(select), 'Homem cis')).toBe('filled');
    expect(select.value).toBe('cis');
  });

  it('skips selects with no matching option', async () => {
    const select = document.createElement('select');
    select.innerHTML = '<option value="a">Alpha</option>';
    expect(await fill(fieldOf(select), 'zzz')).toBe('skipped');
    expect(select.value).toBe('a');
  });

  it('always skips file inputs - the human attaches those', async () => {
    const input = document.createElement('input');
    input.type = 'file';
    expect(await fill(fieldOf(input), 'anything')).toBe('skipped');
  });

  it('fills contenteditable elements and skips other nodes', async () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    expect(await fill(fieldOf(editable), 'rich text')).toBe('filled');
    expect(editable.textContent).toBe('rich text');

    const plain = document.createElement('div');
    expect(await fill(fieldOf(plain), 'x')).toBe('skipped');
  });
});

describe('fillField - combobox', () => {
  it('fills a combobox by opening it and clicking the matching option', async () => {
    document.body.innerHTML = `
      <div class="field">
        <span>Sexo</span>
        <div role="combobox" id="sexo" aria-label="Sexo" tabindex="0"></div>
        <ul role="listbox" hidden>
          <li role="option">Feminino</li>
          <li role="option">Masculino</li>
        </ul>
      </div>`;
    const box = document.getElementById('sexo') as HTMLElement;
    box.addEventListener('click', () => {
      const list = box.parentElement?.querySelector('[role="listbox"]');
      if (list) list.removeAttribute('hidden');
    });
    const option = document.querySelectorAll<HTMLElement>('[role="option"]')[1];
    if (!option) throw new Error('expected Masculino option');
    const picked: string[] = [];
    option.addEventListener('click', () => picked.push(option.textContent));

    const field = extractFields().find((f) => f.key === 'sexo');
    if (!field) throw new Error('expected combobox field');
    expect(field.kind).toBe('combobox');
    expect(field.label).toBe('Sexo');
    expect(await fill(field, 'masculino')).toBe('filled');
    expect(picked).toEqual(['Masculino']);
  });

  it('skips a combobox when no option matches', async () => {
    document.body.innerHTML = `
      <div role="combobox" id="box" aria-label="Gênero"></div>
      <ul role="listbox">
        <li role="option">A</li>
        <li role="option">B</li>
      </ul>`;
    const box = document.getElementById('box') as HTMLElement;
    const field = fieldOf(box);
    field.kind = 'combobox';
    expect(await fill(field, 'qqq')).toBe('skipped');
  });

  it('fills a combobox via token fallback when substrings miss', async () => {
    document.body.innerHTML = `
      <div role="combobox" id="gen" aria-label="Gênero"></div>
      <ul role="listbox">
        <li role="option">Cisgênero</li>
        <li role="option">Transgênero</li>
        <li role="option">Não binário</li>
        <li role="option" hidden>Oculto</li>
      </ul>`;
    const box = document.getElementById('gen') as HTMLElement;
    const field = fieldOf(box);
    field.kind = 'combobox';
    const picked: string[] = [];
    for (const option of document.querySelectorAll<HTMLElement>(
      '[role="option"]',
    )) {
      option.addEventListener('click', () =>
        picked.push(option.textContent ?? ''),
      );
    }
    expect(await fill(field, 'Homem cis')).toBe('filled');
    expect(picked).toEqual(['Cisgênero']);
  });
});

describe('fillField - permit gate', () => {
  it('returns blocked and performs zero DOM writes without a live permit', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const forged = { siteId: 'spec' } as FillPermit;
    expect(await fillField(fieldOf(input), 'x', forged)).toBe('blocked');
    expect(input.value).toBe('');
  });
});

describe('fillField - outcome vocabulary', () => {
  it('only returns outcomes declared in FILL_OUTCOMES', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const outcomes: FillOutcome[] = [
      await fill(fieldOf(input), 'x'),
      await fill(fieldOf(input), ''),
    ];
    for (const outcome of outcomes) {
      expect(FILL_OUTCOMES).toContain(outcome);
    }
  });
});

describe('fillField - failure handling', () => {
  it('returns failed when the native value setter throws', async () => {
    const input = document.createElement('input');
    const proto = HTMLInputElement.prototype;
    const original = Object.getOwnPropertyDescriptor(proto, 'value');
    if (!original) throw new Error('expected input value descriptor');
    Object.defineProperty(proto, 'value', {
      ...original,
      set: () => {
        throw new Error('read-only');
      },
    });
    try {
      expect(await fill(fieldOf(input), 'x')).toBe('failed');
    } finally {
      Object.defineProperty(proto, 'value', original);
    }
  });
});
