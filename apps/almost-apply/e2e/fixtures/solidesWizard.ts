import type { BrowserContext } from '@playwright/test';
import type { WizardHtml } from './wizardDom';

export const SOLIDES_WIZARD_ORIGIN = 'https://perfil.vagas.solides.com.br';
export const SOLIDES_WIZARD_URL = `${SOLIDES_WIZARD_ORIGIN}/curriculo?vacancyId=952113`;

export { SOLIDES_STEPS } from './solidesSteps';
export type {
  WizardField,
  WizardHtml,
  WizardKind,
  WizardStep,
} from './wizardDom';
export {
  buildSolidesLoginWallHtml,
  buildSolidesWizardHtml,
  WIZARD_KINDS,
} from './wizardDom';

/** Serve wizard HTML for any *.vagas.solides.com.br URL via route interception. */
export async function installSolidesRoute(
  context: BrowserContext,
  html: WizardHtml,
): Promise<void> {
  await context.route(
    (url) => url.hostname.endsWith('vagas.solides.com.br'),
    (route) => {
      const url = new URL(route.request().url());
      const body = typeof html === 'function' ? html(url) : html;
      return route.fulfill({ contentType: 'text/html', body });
    },
  );
}
