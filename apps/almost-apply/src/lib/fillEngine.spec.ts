/** @jest-environment jsdom */

import { installCssEscape, mockVisibleRects } from '../specHelpers';
import {
  DOM_FIELD_KINDS,
  type DomField,
  extractFields,
  fillField,
  findNextButton,
  hasLoginWall,
  matchSlot,
} from './fillEngine';

function fieldOf(element: HTMLElement, label = ''): DomField {
  return { element, kind: 'text', label, key: '' };
}

beforeAll(installCssEscape);

beforeEach(() => {
  mockVisibleRects();
  document.body.innerHTML = '';
});

afterEach(() => {
  jest.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

describe('matchSlot', () => {
  it.each([
    ['E-mail', 'email'],
    ['Telefone', 'phone'],
    ['Celular', 'phone'],
    ['Cidade', 'location'],
    ['LinkedIn', 'linkedin'],
    ['GitHub', 'github'],
    ['Site pessoal', 'website'],
    ['Portfolio', 'website'],
    ['Autorização para trabalhar', 'work_authorization'],
    ['Precisa de visto?', 'sponsorship'],
    ['Pretensão salarial', 'salary_expectation'],
    ['Disponibilidade', 'start_date'],
    ['Pronome', 'pronouns'],
    ['Gênero', 'gender'],
    ['Raça', 'ethnicity'],
    ['Veterano', 'veteran_status'],
    ['Deficiência', 'disability_status'],
    ['Primeiro nome', 'first_name'],
    ['Sobrenome', 'last_name'],
    ['Nome completo', 'full_name'],
  ])('maps %j to slot %s', (text, slot) => {
    expect(matchSlot(text)).toBe(slot);
  });

  it('returns null for unrelated labels', () => {
    expect(matchSlot('Cor favorita')).toBeNull();
    expect(matchSlot('')).toBeNull();
  });

  it.each(['Company name', 'User name', 'File upload', 'Nome da empresa'])(
    'rejects full_name false positives like %j',
    (text) => {
      expect(matchSlot(text)).toBeNull();
    },
  );
});

describe('extractFields', () => {
  it('collects visible text inputs, textareas and selects with resolved labels', () => {
    document.body.innerHTML = `
      <form>
        <label for="email">E-mail</label>
        <input id="email" name="email" />
        <textarea aria-label="Sobre você"></textarea>
        <select name="country"><option>BR</option></select>
      </form>`;

    const fields = extractFields();
    expect(fields.map((f) => [f.kind, f.label, f.key])).toEqual([
      ['text', 'E-mail', 'email'],
      ['textarea', 'Sobre você', ''],
      ['select', 'country', 'country'],
    ]);
  });

  it('skips hidden, disabled, submit-type and invisible controls', () => {
    document.body.innerHTML = `
      <input type="hidden" name="secret" />
      <input type="submit" value="Enviar" />
      <input name="off" disabled />
      <input name="ghost" style="display:none" />
      <input name="real" />`;

    const fields = extractFields();
    expect(fields).toHaveLength(1);
    expect(fields[0]?.key).toBe('real');
  });

  it('resolves labels from aria-labelledby, wrapping label, placeholder then name', () => {
    document.body.innerHTML = `
      <span id="lbl">Cidade</span>
      <input aria-labelledby="lbl" />
      <label>Telefone <input name="phone" /></label>
      <input placeholder="LinkedIn URL" />
      <input name="first_name" />`;

    const fields = extractFields();
    expect(fields.map((f) => f.label)).toEqual([
      'Cidade',
      'Telefone',
      'LinkedIn URL',
      'first name',
    ]);
  });

  it('classifies every declared field kind', () => {
    document.body.innerHTML = `
      <input name="a" />
      <textarea name="b"></textarea>
      <select name="c"><option>x</option></select>
      <input type="checkbox" name="d" />
      <input type="radio" name="e" />
      <input type="file" name="f" />`;

    const kinds = extractFields().map((f) => f.kind);
    for (const kind of DOM_FIELD_KINDS) {
      if (kind === 'other') continue;
      expect(kinds).toContain(kind);
    }
  });
});

describe('fillField', () => {
  it('sets a text input via the native setter and fires input+change', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const seen: string[] = [];
    input.addEventListener('input', () => seen.push('input'));
    input.addEventListener('change', () => seen.push('change'));

    expect(fillField(fieldOf(input), 'hello')).toBe('filled');
    expect(input.value).toBe('hello');
    expect(seen).toEqual(['input', 'change']);
  });

  it('returns filled without rewriting when the value already matches', () => {
    const input = document.createElement('input');
    input.value = 'same';
    const spy = jest.spyOn(input, 'dispatchEvent');
    expect(fillField(fieldOf(input), 'same')).toBe('filled');
    expect(spy).not.toHaveBeenCalled();
  });

  it.each([
    ['sim', true],
    ['yes', true],
    ['1', true],
    ['correct', true],
    ['não', false],
    ['no', false],
    ['', false],
  ])('maps checkbox value %j to checked=%s', (value, checked) => {
    const input = document.createElement('input');
    input.type = 'checkbox';
    expect(fillField(fieldOf(input), value)).toBe('filled');
    expect(input.checked).toBe(checked);
  });

  it('checks a radio only when its value or label matches the answer', () => {
    const yes = document.createElement('input');
    yes.type = 'radio';
    yes.value = 'Sim';
    const field = fieldOf(yes, 'Autorizado a trabalhar?');

    expect(fillField(field, 'sim')).toBe('filled');
    expect(yes.checked).toBe(true);

    const other = document.createElement('input');
    other.type = 'radio';
    other.value = 'Não';
    const otherField = fieldOf(other, 'Autorizado a trabalhar?');
    expect(fillField(otherField, 'sim')).toBe('skipped');
    expect(other.checked).toBe(false);
  });

  it('selects an option by exact then partial normalized match', () => {
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="br">Brasil</option><option value="pt">Portugal</option>';

    expect(fillField(fieldOf(select), 'brasil')).toBe('filled');
    expect(select.value).toBe('br');

    const select2 = document.createElement('select');
    select2.innerHTML = '<option value="x">São Paulo</option>';
    expect(fillField(fieldOf(select2), 'paulo')).toBe('filled');
    expect(select2.value).toBe('x');
  });

  it('skips selects with no matching option', () => {
    const select = document.createElement('select');
    select.innerHTML = '<option value="a">Alpha</option>';
    expect(fillField(fieldOf(select), 'zzz')).toBe('skipped');
    expect(select.value).toBe('a');
  });

  it('always skips file inputs — the human attaches those', () => {
    const input = document.createElement('input');
    input.type = 'file';
    expect(fillField(fieldOf(input), 'anything')).toBe('skipped');
  });

  it('fills contenteditable elements and skips other nodes', () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    expect(fillField(fieldOf(editable), 'rich text')).toBe('filled');
    expect(editable.textContent).toBe('rich text');

    const plain = document.createElement('div');
    expect(fillField(fieldOf(plain), 'x')).toBe('skipped');
  });

  it('returns failed when the native value setter throws', () => {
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
      expect(fillField(fieldOf(input), 'x')).toBe('failed');
    } finally {
      Object.defineProperty(proto, 'value', original);
    }
  });
});

describe('findNextButton — the never-submit invariant', () => {
  it('finds pt-BR and en advance buttons', () => {
    document.body.innerHTML = '<button>Próximo</button>';
    expect(findNextButton()?.textContent).toBe('Próximo');

    document.body.innerHTML = '<button>Continue</button>';
    expect(findNextButton()?.textContent).toBe('Continue');
  });

  it('never returns submit-like buttons', () => {
    document.body.innerHTML = `
      <button>Enviar</button>
      <button>Finalizar candidatura</button>
      <button>Submit application</button>
      <input type="submit" value="Concluir" />`;
    expect(findNextButton()).toBeNull();
  });

  it('prefers the advance button over a co-located submit button', () => {
    document.body.innerHTML = `
      <button>Enviar</button>
      <button>Avançar</button>`;
    expect(findNextButton()?.textContent).toBe('Avançar');
  });

  it('skips invisible candidates and honors aria-label/value', () => {
    document.body.innerHTML = `
      <button style="display:none">Próximo</button>
      <button aria-label="Go to next step">OK</button>
      <input type="submit" value="Seguinte" />`;
    const found = findNextButton();
    expect(found?.getAttribute('aria-label')).toBe('Go to next step');
  });
});

describe('hasLoginWall', () => {
  it('is false on a normal page', () => {
    document.body.innerHTML = '<input name="email" />';
    expect(hasLoginWall()).toBe(false);
  });

  it.each(['/login', '/entrar', '/sign-in'])(
    'is true on auth path %s',
    (path) => {
      window.history.pushState({}, '', path);
      expect(hasLoginWall()).toBe(true);
    },
  );

  it('is true when a password field is present', () => {
    document.body.innerHTML = '<input type="password" name="pw" />';
    expect(hasLoginWall()).toBe(true);
  });
});
