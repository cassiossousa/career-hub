import { expect, test } from './fixtures/extension';

test.describe('almost-apply smoke', () => {
  test('background service worker is alive', async ({ serviceWorker }) => {
    const result = await serviceWorker.evaluate(() => 1 + 1);
    expect(result).toBe(2);
  });

  test('popup renders the setup state without an API key', async ({
    extensionContext,
    extensionId,
  }) => {
    const popup = await extensionContext.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await expect(
      popup.getByRole('heading', { name: 'Almost Apply' }),
    ).toBeVisible();
    await expect(
      popup.getByRole('button', { name: 'Open settings' }),
    ).toBeVisible();
  });

  test('options page renders the connection form', async ({
    extensionContext,
    extensionId,
  }) => {
    const options = await extensionContext.newPage();
    await options.goto(`chrome-extension://${extensionId}/options.html`);
    await expect(options.getByLabel('API base URL')).toBeVisible();
    await expect(options.getByLabel('API key')).toBeVisible();
    await expect(
      options.getByRole('button', { name: 'Test connection' }),
    ).toBeVisible();
  });
});
