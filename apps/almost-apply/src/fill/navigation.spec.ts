/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { mockVisibleRects } from '../testkit/specHelpers';
import { findNextButton, hasLoginWall } from './navigation';

beforeEach(() => {
  mockVisibleRects();
  document.body.innerHTML = '';
});

afterEach(() => {
  jest.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

describe('findNextButton - the never-submit invariant', () => {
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
