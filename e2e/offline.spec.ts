import { expect, test } from '@playwright/test';

test('a browser that refuses the offline cache is told so', async ({ page }) => {
  // Service workers are blocked for every test but the one below (see playwright.config.ts).
  await page.goto('/');
  await expect(page.locator('.version')).toContainText('Este navegador não guarda o jogo para jogar sem internet');
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('once ready, a round plays with no internet, 3D included', async ({ page, context }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    // "Ready" means the service worker has cached the whole game.
    await expect(page.locator('.version')).toContainText('Pronto para jogar sem internet', { timeout: 40_000 });

    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button', { name: /^Começar/ }).click();
    for (const name of ['Ana', 'Rui', 'Zé']) {
      await page.locator('#entry').fill(name);
      await page.locator('#entry').press('Enter');
    }
    await page.getByRole('button', { name: /Apresentar o prémio/ }).click();
    await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
    await expect(page.locator('.prize-name')).toHaveText('Balão de Natal');
    await page.getByRole('button', { name: /Abrir os lances/ }).click();
    for (const bid of ['5', '1', '3']) {
      await page.locator('#entry').fill(bid);
      await page.locator('#entry').press('Enter');
    }
    await page.getByRole('button', { name: /Revelar o preço/ }).click();
    await expect(page.locator('.board.win')).toContainText('12,49 €', { timeout: 15_000 });
    // The fonts came from the cache too.
    expect(await page.evaluate(() => document.fonts.check('64px Bungee'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
