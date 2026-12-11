import { expect, test } from '@playwright/test';

test.describe('in English', () => {
  test.use({ locale: 'en-GB' });

  test('the game follows the browser, keeps its name and writes prices the English way', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { name: 'Acerta no Preço!' })).toBeVisible();
    await expect(page.getByText('Community Party')).toBeVisible();
    await expect(page.getByText(/^Made by Luís Costa/)).toBeVisible();

    await page.getByRole('button', { name: /^Start/ }).click();
    await expect(page.locator('.trail li')).toHaveText(['Prize 1', 'Prize 2', 'Prize 3', 'The Wheel', 'Final Showcase']);
    for (const name of ['Ana', 'Rui', 'Zé']) {
      await page.locator('#entry').fill(name);
      await page.locator('#entry').press('Enter');
    }
    await page.getByRole('button', { name: /Show the prize/ }).click();
    await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
    await expect(page.locator('.prize-name')).toHaveText('Christmas Balloon');
    await page.getByRole('button', { name: /Open the bidding/ }).click();
    await expect(page.locator('#entry')).toHaveAttribute('placeholder', '0.00');
    for (const bid of ['5.00', '1', '3,00']) {
      await page.locator('#entry').fill(bid);
      await page.locator('#entry').press('Enter');
    }
    await page.getByRole('button', { name: /Reveal the price/ }).click();
    await expect(page.locator('.board.win')).toContainText('€12.49', { timeout: 15_000 });
  });
});

test.describe('in Brazilian Portuguese', () => {
  test.use({ locale: 'pt-BR' });

  test('uses the Brazilian words', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await page.getByRole('button', { name: /^Começar/ }).click();
    await expect(page.locator('.trail li').first()).toHaveText('1º Prêmio');
    await expect(page.locator('.trail li').last()).toHaveText('Vitrine Final');
    await expect(page.locator('#entry-label')).toHaveText('Participante 1');
  });
});

test('a language chosen in the setup wins over the browser', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('acerta-no-preco:setup', JSON.stringify({ app: 'acerta-no-preco', version: 1, settings: { language: 'es' } }));
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Empezar/ })).toBeVisible();
  await expect(page.getByText('Fiesta de la Comunidad')).toBeVisible();
});
