/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { installDomSpecLifecycle } from '../testkit/specHelpers';
import {
  authorizePageFill,
  findBoundaryControl,
  isBoundaryControl,
  isFillPermit,
  issueFillPermit,
  normalizeSpec,
  resolveSiteForUrl,
  verifyPageBoundary,
} from './boundary';
import { SITE_REGISTRY } from './siteRegistry';

installDomSpecLifecycle();

const SOLIDES_ENTRY = SITE_REGISTRY.find((e) => e.siteId === 'solides');
const GREENHOUSE_ENTRY = SITE_REGISTRY.find((e) => e.siteId === 'greenhouse');

if (!SOLIDES_ENTRY || !GREENHOUSE_ENTRY) {
  throw new Error('registry must ship solides + greenhouse entries');
}

describe('resolveSiteForUrl', () => {
  it.each([
    'https://perfil.vagas.solides.com.br/curriculo?vacancyId=1',
    'https://vagas.solides.com.br/curriculo',
  ])('resolves the solides entry for %s', (url) => {
    expect(resolveSiteForUrl(url)?.siteId).toBe('solides');
  });

  it('stays inert on non-curriculo Sólides pages', () => {
    expect(
      resolveSiteForUrl('https://perfil.vagas.solides.com.br/vaga/123'),
    ).toBeNull();
  });

  it.each([
    'https://job-boards.greenhouse.io/figma/jobs/123',
    'https://boards.greenhouse.io/figma/jobs/123',
  ])('resolves the greenhouse entry for %s', (url) => {
    expect(resolveSiteForUrl(url)?.siteId).toBe('greenhouse');
  });

  it('stays inert on Greenhouse board indexes', () => {
    expect(
      resolveSiteForUrl('https://job-boards.greenhouse.io/figma'),
    ).toBeNull();
  });

  it.each([
    'https://jobs.lever.co/acme/apply',
    'https://jobs.eu.lever.co/acme/apply/',
  ])('resolves the lever entry for %s', (url) => {
    expect(resolveSiteForUrl(url)?.siteId).toBe('lever');
  });

  it.each([
    'https://boards.lever.co/acme/jobs/1',
    'https://jobs.lever.co/acme/1',
    'https://example.com/curriculo',
    'not a url',
  ])('returns null for unsupported or malformed URL %s', (url) => {
    expect(resolveSiteForUrl(url)).toBeNull();
  });
});

describe('normalizeSpec', () => {
  it('returns null for missing or empty specs', () => {
    expect(normalizeSpec(null)).toBeNull();
    expect(normalizeSpec(undefined)).toBeNull();
    expect(normalizeSpec({})).toBeNull();
    expect(normalizeSpec({ selector: '  ', labelPattern: '' })).toBeNull();
  });

  it('trims fields and drops absent ones', () => {
    expect(normalizeSpec({ selector: ' button ', labelPattern: ' ' })).toEqual({
      selector: 'button',
    });
  });
});

function renderButtons(html: string): HTMLButtonElement[] {
  document.body.innerHTML = html;
  const buttons = Array.from(document.querySelectorAll('button'));
  if (buttons.length === 0) throw new Error('expected buttons');
  return buttons;
}

function renderButton(html: string): HTMLButtonElement {
  const [button] = renderButtons(html);
  if (!button) throw new Error('expected button');
  return button;
}

describe('isBoundaryControl / findBoundaryControl', () => {
  it.each([
    ['candidat', true],
    ['enviar', true],
    ['xyz', false],
  ])('label pattern %s matches=%s', (pattern, expected) => {
    const button = renderButton('<button>Enviar candidatura</button>');
    expect(isBoundaryControl({ labelPattern: pattern }, button)).toBe(expected);
  });

  it('requires both selector and label when both are given', () => {
    const [submit, plain] = renderButtons(
      '<button type="submit">Submit application</button>' +
        '<button type="button">Submit application</button>',
    );
    const spec = {
      selector: 'button[type="submit"]',
      labelPattern: 'submit',
    };
    if (!submit || !plain) throw new Error('expected buttons');
    expect(isBoundaryControl(spec, submit)).toBe(true);
    expect(isBoundaryControl(spec, plain)).toBe(false);
  });

  it.each([
    { selector: '[[[', labelPattern: 'enviar' },
    { labelPattern: '([' },
  ])('treats invalid spec %j as non-matching', (spec) => {
    const button = renderButton('<button>Enviar</button>');
    expect(isBoundaryControl(spec, button)).toBe(false);
  });

  it('findBoundaryControl returns the first visible match', () => {
    document.body.innerHTML = `
      <button style="display:none">Enviar candidatura</button>
      <button>Salvar</button>
      <button>Enviar candidatura</button>`;
    const found = findBoundaryControl(document, {
      labelPattern: 'candidat',
    });
    expect(found?.textContent).toBe('Enviar candidatura');
    expect(
      findBoundaryControl(document, { labelPattern: 'inexistente' }),
    ).toBeNull();
  });

  it('findBoundaryControl treats an invalid selector spec as no match', () => {
    document.body.innerHTML = '<button>Enviar candidatura</button>';
    expect(findBoundaryControl(document, { selector: '[[[' })).toBeNull();
  });

  it('a selector-only spec matches without needing a label pattern', () => {
    const button = renderButton(
      '<button type="submit">Qualquer texto</button>',
    );
    expect(
      isBoundaryControl({ selector: 'button[type="submit"]' }, button),
    ).toBe(true);
  });
});

describe('verifyPageBoundary', () => {
  const SOLIDES_SPEC = { labelPattern: 'enviar|candidat' };

  it('advance-path passes with a next-like control and no boundary control', () => {
    document.body.innerHTML = '<button>Avançar</button>';
    expect(verifyPageBoundary(SOLIDES_ENTRY, SOLIDES_SPEC, document)).toBe(
      true,
    );
  });

  it('advance-path passes on the final page via the boundary control', () => {
    document.body.innerHTML = '<button>Enviar candidatura</button>';
    expect(verifyPageBoundary(SOLIDES_ENTRY, SOLIDES_SPEC, document)).toBe(
      true,
    );
  });

  it('advance-path fails when neither a next nor the boundary is visible', () => {
    document.body.innerHTML = '<button>Salvar currículo</button>';
    expect(verifyPageBoundary(SOLIDES_ENTRY, SOLIDES_SPEC, document)).toBe(
      false,
    );
  });

  it('submit-present requires the boundary control itself', () => {
    document.body.innerHTML = '<button>Avançar</button>';
    expect(
      verifyPageBoundary(
        GREENHOUSE_ENTRY,
        { labelPattern: 'submit' },
        document,
      ),
    ).toBe(false);
    document.body.innerHTML =
      '<button type="submit">Submit application</button>';
    expect(
      verifyPageBoundary(
        GREENHOUSE_ENTRY,
        { selector: 'button[type="submit"]', labelPattern: 'submit' },
        document,
      ),
    ).toBe(true);
  });
});

describe('FillPermit', () => {
  it('mints permits that pass the runtime membership check', () => {
    const permit = issueFillPermit('solides');
    expect(isFillPermit(permit)).toBe(true);
    expect(permit.siteId).toBe('solides');
  });

  it('rejects forged or plain objects', () => {
    expect(isFillPermit({ siteId: 'solides' })).toBe(false);
    expect(isFillPermit(null)).toBe(false);
    expect(isFillPermit('permit')).toBe(false);
    expect(isFillPermit(undefined)).toBe(false);
  });
});

describe('authorizePageFill', () => {
  it('returns a permit when the boundary verifies', () => {
    document.body.innerHTML = '<button>Avançar</button>';
    const permit = authorizePageFill(
      SOLIDES_ENTRY,
      { labelPattern: 'enviar|candidat' },
      document,
    );
    expect(permit).not.toBeNull();
    expect(isFillPermit(permit)).toBe(true);
  });

  it('returns null when the boundary cannot be identified', () => {
    document.body.innerHTML = '<p>nothing actionable</p>';
    expect(
      authorizePageFill(
        SOLIDES_ENTRY,
        { labelPattern: 'enviar|candidat' },
        document,
      ),
    ).toBeNull();
  });
});
