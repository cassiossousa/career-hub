/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { type FillPermit, issueFillPermit } from '../boards/boundary';
import { installDomSpecLifecycle } from '../testkit/specHelpers';
import {
  FILL_OUTCOMES,
  type FillOutcome,
  fillField,
  fillOptionGroup,
} from './actions';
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

function member(element: HTMLElement, label: string, value = ''): DomField {
  if (element instanceof HTMLInputElement) element.value = value;
  return { element, kind: 'text', label, key: '' };
}

function checkbox(label: string, value = ''): DomField {
  const input = document.createElement('input');
  input.type = 'checkbox';
  return member(input, label, value);
}

function textMember(label: string): DomField {
  const input = document.createElement('input');
  input.type = 'text';
  return member(input, label);
}

function radioMember(label: string): DomField {
  const input = document.createElement('input');
  input.type = 'radio';
  return member(input, label);
}

function comboboxWithOptions(optionsHtml: string): {
  box: HTMLElement;
  field: DomField;
  picked: () => string[];
} {
  document.body.innerHTML = `
    <div role="combobox" id="box" aria-label="Gênero"></div>
    <ul role="listbox">${optionsHtml}</ul>`;
  const box = document.getElementById('box') as HTMLElement;
  const field = fieldOf(box);
  field.kind = 'combobox';
  const picked: string[] = [];
  for (const option of document.querySelectorAll<HTMLElement>(
    '[role="option"]',
  )) {
    option.addEventListener('click', () => picked.push(option.textContent));
  }
  return { box, field, picked: () => picked };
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
      option.addEventListener('click', () => picked.push(option.textContent));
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

describe('fillField - event contract', () => {
  it('checkbox change events are typed and bubble', async () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    document.body.appendChild(input);
    const seen: string[] = [];
    input.addEventListener('change', (event) => {
      seen.push(`${event.type}:${String(event.bubbles)}`);
    });
    expect(await fill(fieldOf(input), 'sim')).toBe('filled');
    expect(seen).toEqual(['change:true']);
  });

  it('select change events are typed and bubble', async () => {
    const select = document.createElement('select');
    select.innerHTML = '<option value="a">Alpha</option>';
    document.body.appendChild(select);
    const seen: string[] = [];
    select.addEventListener('change', (event) => {
      seen.push(`${event.type}:${String(event.bubbles)}`);
    });
    expect(await fill(fieldOf(select), 'alpha')).toBe('filled');
    expect(seen).toEqual(['change:true']);
  });

  it('contenteditable input events are typed and bubble', async () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    document.body.appendChild(editable);
    const seen: string[] = [];
    editable.addEventListener('input', (event) => {
      seen.push(`${event.type}:${String(event.bubbles)}`);
    });
    expect(await fill(fieldOf(editable), 'text')).toBe('filled');
    expect(seen).toEqual(['input:true']);
  });
});

describe('fillField - checkbox truthiness edges', () => {
  it('does not treat a negated word as truthy', async () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    document.body.appendChild(input);
    expect(await fill(fieldOf(input), 'incorrect')).toBe('filled');
    expect(input.checked).toBe(false);
  });

  it('trims surrounding whitespace before matching', async () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    document.body.appendChild(input);
    expect(await fill(fieldOf(input), '  sim  ')).toBe('filled');
    expect(input.checked).toBe(true);
  });
});

describe('fillField - select match precedence', () => {
  it('prefers an exact option over an earlier partial match', async () => {
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="brx">Brasil X</option><option value="br">Brasil</option>';
    expect(await fill(fieldOf(select), 'brasil')).toBe('filled');
    expect(select.value).toBe('br');
  });

  it('matches a wanted text that merely contains the option text', async () => {
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="sp">São Paulo</option><option value="rj">Rio de Janeiro</option>';
    expect(await fill(fieldOf(select), 'Rio ou São Paulo')).toBe('filled');
    expect(select.value).toBe('sp');
  });

  it('matches a substring the token fallback cannot see', async () => {
    const select = document.createElement('select');
    select.innerHTML = '<option value="sp">São Paulo</option>';
    expect(await fill(fieldOf(select), 'aulo')).toBe('filled');
    expect(select.value).toBe('sp');
  });
});

describe('fillOptionGroup', () => {
  it('returns blocked for a forged permit', () => {
    const forged = { siteId: 'spec' } as FillPermit;
    expect(fillOptionGroup([checkbox('Alpha')], 'alpha', forged)).toBe(
      'blocked',
    );
  });

  it('checks a member on a forward fuzzy label match', () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    const field = member(input, 'São Paulo');
    expect(fillOptionGroup([field], 'paulo', PERMIT)).toBe('filled');
    expect(input.checked).toBe(true);
  });

  it('checks a member on a reverse fuzzy label match', () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    const field = member(input, 'São');
    expect(fillOptionGroup([field], 'São Paulo', PERMIT)).toBe('filled');
    expect(input.checked).toBe(true);
  });

  it('prefers an exact-text member over an earlier fuzzy one', () => {
    const fuzzy = checkbox('Simples');
    const exact = checkbox('Sim');
    const fuzzyInput = fuzzy.element as HTMLInputElement;
    const exactInput = exact.element as HTMLInputElement;
    expect(fillOptionGroup([fuzzy, exact], 'sim', PERMIT)).toBe('filled');
    expect(exactInput.checked).toBe(true);
    expect(fuzzyInput.checked).toBe(false);
  });

  it('skips a member whose empty value must not fuzzy-match', () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    const field = member(input, 'Alpha');
    expect(fillOptionGroup([field], 'gamma', PERMIT)).toBe('skipped');
    expect(input.checked).toBe(false);
  });

  it('does not check non-input members', () => {
    const div = document.createElement('div');
    const field = member(div, 'Alpha');
    expect(fillOptionGroup([field], 'alpha', PERMIT)).toBe('skipped');
  });

  it('checks a shared member only once across duplicate parts', () => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    const field = member(input, 'Sim');
    const seen: string[] = [];
    input.addEventListener('change', (event) => {
      seen.push(`${event.type}:${String(event.bubbles)}`);
    });
    expect(fillOptionGroup([field], 'Sim, Sim', PERMIT)).toBe('filled');
    expect(seen).toEqual(['change:true']);
  });

  it('skips empty comma-separated parts instead of fuzzy-matching all', () => {
    const alpha = checkbox('Alpha');
    const sim = checkbox('Sim');
    const nao = checkbox('Não');
    expect(fillOptionGroup([alpha, sim, nao], 'Sim, ,Não', PERMIT)).toBe(
      'filled',
    );
    expect((alpha.element as HTMLInputElement).checked).toBe(false);
    expect((sim.element as HTMLInputElement).checked).toBe(true);
    expect((nao.element as HTMLInputElement).checked).toBe(true);
  });

  it('treats a mixed checkbox/radio group as a single-answer radio', () => {
    const box = checkbox('Alpha');
    const radioInput = document.createElement('input');
    radioInput.type = 'radio';
    const radio = member(radioInput, 'Beta');
    expect(fillOptionGroup([box, radio], 'Alpha,Beta', PERMIT)).toBe('filled');
    expect((box.element as HTMLInputElement).checked).toBe(true);
    expect(radioInput.checked).toBe(false);
  });

  it('does not split comma answers for non-checkbox groups', () => {
    const alpha = textMember('Alpha');
    const beta = textMember('Beta');
    expect(fillOptionGroup([alpha, beta], 'Alpha,Beta', PERMIT)).toBe('filled');
    expect((alpha.element as HTMLInputElement).checked).toBe(true);
    expect((beta.element as HTMLInputElement).checked).toBe(false);
  });

  it('does not comma-split pure radio groups', () => {
    const alpha = radioMember('Alpha');
    const beta = radioMember('Beta');
    expect(fillOptionGroup([alpha, beta], 'Alpha,Beta', PERMIT)).toBe('filled');
    expect((alpha.element as HTMLInputElement).checked).toBe(true);
    expect((beta.element as HTMLInputElement).checked).toBe(false);
  });

  it('returns failed when member inspection throws', () => {
    const broken = {} as DomField;
    expect(fillOptionGroup([broken], 'x', PERMIT)).toBe('failed');
  });
});

describe('fillField - combobox internals', () => {
  it('clicks options with bubbling mousedown, mouseup and click', async () => {
    const { field } = comboboxWithOptions(
      '<li role="option">Feminino</li><li role="option">Masculino</li>',
    );
    const seen: string[] = [];
    for (const option of document.querySelectorAll<HTMLElement>(
      '[role="option"]',
    )) {
      for (const type of ['mousedown', 'mouseup', 'click']) {
        option.addEventListener(type, (event) => {
          seen.push(`${type}:${String(event.bubbles)}`);
        });
      }
    }
    expect(await fill(field, 'masculino')).toBe('filled');
    expect(seen).toEqual(['mousedown:true', 'mouseup:true', 'click:true']);
  });

  it('clicks the first substring match in DOM order', async () => {
    const { field, picked } = comboboxWithOptions(
      '<li role="option">Masculino Backup</li><li role="option">Masculino</li>',
    );
    expect(await fill(field, 'masculino')).toBe('filled');
    expect(picked()).toEqual(['Masculino Backup']);
  });

  it('types the wanted value into a text input inside the combobox', async () => {
    document.body.innerHTML = `
      <div role="combobox" id="box" aria-label="Gênero">
        <input type="text" id="inner" />
      </div>
      <ul role="listbox"><li role="option">Feminino</li></ul>`;
    const box = document.getElementById('box') as HTMLElement;
    const field = fieldOf(box);
    field.kind = 'combobox';
    const inner = document.getElementById('inner') as HTMLInputElement;
    expect(await fill(field, 'feminino')).toBe('filled');
    expect(inner.value).toBe('feminino');
  });

  it.each(['search', ''])(
    'types into combobox inputs of type "%s"',
    async (type) => {
      document.body.innerHTML = `
        <div role="combobox" id="box" aria-label="Gênero">
          <input type="${type}" id="inner" />
        </div>
        <ul role="listbox"><li role="option">Feminino</li></ul>`;
      const box = document.getElementById('box') as HTMLElement;
      const field = fieldOf(box);
      field.kind = 'combobox';
      const inner = document.getElementById('inner') as HTMLInputElement;
      expect(await fill(field, 'feminino')).toBe('filled');
      expect(inner.value).toBe('feminino');
    },
  );

  it('does not type into non-text combobox inputs', async () => {
    document.body.innerHTML = `
      <div role="combobox" id="box" aria-label="Gênero">
        <input type="number" id="inner" />
      </div>
      <ul role="listbox"><li role="option">Feminino</li></ul>`;
    const box = document.getElementById('box') as HTMLElement;
    const field = fieldOf(box);
    field.kind = 'combobox';
    const inner = document.getElementById('inner') as HTMLInputElement;
    expect(await fill(field, 'feminino')).toBe('filled');
    expect(inner.value).toBe('');
  });

  it('polls options exactly COMBOBOX_MAX_TRIES times before skipping', async () => {
    const timeoutSpy = jest.spyOn(global, 'setTimeout');
    const { field } = comboboxWithOptions(
      '<li role="option">Alpha</li><li role="option">Beta</li>',
    );
    expect(await fill(field, 'qqq')).toBe('skipped');
    expect(timeoutSpy).toHaveBeenCalledTimes(20);
  });
});
