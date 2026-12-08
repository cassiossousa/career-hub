/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { installDomSpecLifecycle } from '../testkit/specHelpers';
import { DOM_FIELD_KINDS, extractFields } from './fields';

installDomSpecLifecycle();

describe('extractFields - collection and visibility', () => {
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
});

describe('extractFields - labels and kinds', () => {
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
      <input type="file" name="f" />
      <div role="combobox" aria-label="Cidade"></div>`;

    const kinds = extractFields().map((f) => f.kind);
    for (const kind of DOM_FIELD_KINDS) {
      if (kind === 'other') continue;
      expect(kinds).toContain(kind);
    }
  });
});
