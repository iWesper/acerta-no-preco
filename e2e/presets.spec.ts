import { expect, test, type Page } from '@playwright/test';

/** Stores a setup the way the game reads it, before the page loads. */
async function useSetup(page: Page, settings: Record<string, unknown>): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem('acerta-no-preco:setup', JSON.stringify({ app: 'acerta-no-preco', version: 1, settings: s }));
  }, settings);
}

const button = (page: Page, name: RegExp) => page.getByRole('button', { name });

async function enter(page: Page, ...values: string[]): Promise<void> {
  for (const value of values) {
    await page.locator('#entry').fill(value);
    await page.locator('#entry').press('Enter');
  }
}

/** The curtain closes and reopens on the prize; the game ignores input until it is fully open. */
async function presentPrize(page: Page): Promise<void> {
  await button(page, /Apresentar o prémio/).click();
  await expect(page.locator('#curtain')).toHaveAttribute('class', 'closed', { timeout: 10_000 });
  await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
}

/** Calls the contestants, takes their bids and reveals the price; returns the winning board. */
async function playRound(page: Page, names: string[], bids: string[]) {
  await enter(page, ...names);
  await presentPrize(page);
  await button(page, /Abrir os lances/).click();
  await enter(page, ...bids);
  await button(page, /Revelar o preço/).click();
  const board = page.locator('.board.win');
  await expect(board).toBeVisible({ timeout: 15_000 });
  return board;
}

const trail = (page: Page) => page.locator('.trail li');

// Each round runs the curtain and the price reveal, a few seconds apiece.
test.describe.configure({ timeout: 120_000 });

test('Miúdos: the closest bid wins even when over, and there is no wheel or final', async ({ page }) => {
  await useSetup(page, {
    preset: 'miudos',
    contestantsPerRound: 2,
    prizes: [
      { name: 'Bola', price: 10, model: 'gift' },
      { name: 'Livro', price: 20, model: 'gift' },
    ],
  });
  await page.goto('/');
  await button(page, /^Começar/).click();
  await expect(trail(page)).toHaveText(['1.º Prémio', '2.º Prémio']);

  // 10,50 € is over the price, but nearer than 8,00 €.
  let board = await playRound(page, ['Ana', 'Rui'], ['8,00', '10,50']);
  await expect(board).toContainText('Rui');
  await button(page, /Próximo prémio/).click();

  board = await playRound(page, ['Bia', 'Zé'], ['19,00', '30,00']);
  await expect(board).toContainText('Bia');
  await button(page, /Ver os vencedores/).click();

  await expect(page.getByText('Parabéns!', { exact: true })).toBeVisible();
  await expect(page.locator('.scores.end .row')).toHaveCount(2);
});

test('Rápido: the two round winners closest to their price play the final', async ({ page }) => {
  await useSetup(page, {
    preset: 'rapido',
    contestantsPerRound: 2,
    prizes: [
      { name: 'Bola', price: 10, model: 'gift' },
      { name: 'Livro', price: 20, model: 'gift' },
      { name: 'Cesta', price: 30, model: 'gift' },
      { name: 'Bicicleta', price: 100, model: 'gift' },
    ],
  });
  await page.goto('/');
  await button(page, /^Começar/).click();
  await expect(trail(page)).toHaveText(['1.º Prémio', '2.º Prémio', '3.º Prémio', 'Montra Final']);

  await playRound(page, ['Ana', 'Rui'], ['9,00', '1,00']); // Ana, 10 % under
  await button(page, /Próximo prémio/).click();
  await playRound(page, ['Bia', 'Zé'], ['19,80', '1,00']); // Bia, 1 % under
  await button(page, /Próximo prémio/).click();
  await playRound(page, ['Caio', 'Eva'], ['29,00', '1,00']); // Caio, 3 % under
  await button(page, /Vamos à Montra Final/).click();

  const callout = page.locator('.callout');
  await expect(callout).toContainText('Bia');
  await expect(callout).toContainText('Caio');
  await expect(callout).not.toContainText('Ana');
  await expect(callout).toContainText('mais perto do preço');

  await presentPrize(page);
  await button(page, /Continuar/).click();
  // The closest of the two chooses whether to bid first or second.
  await expect(page.locator('.board')).toContainText('Mais perto do preço');
  await expect(page.locator('.board')).toContainText('Bia');
  await button(page, /Licita em 1/).click();
  await enter(page, '90,00', '80,00');
  await button(page, /Revelar o preço/).click();
  await expect(page.locator('.board.win')).toContainText('Bia', { timeout: 15_000 });
  await button(page, /Ver os vencedores/).click();
  await expect(page.getByText('Parabéns!', { exact: true })).toBeVisible();
  await expect(page.locator('.scores.end .row')).toHaveCount(4);
});

test('Clássico keeps the wheel and the final in the trail', async ({ page }) => {
  await page.goto('/');
  await button(page, /^Começar/).click();
  await expect(trail(page)).toHaveText(['1.º Prémio', '2.º Prémio', '3.º Prémio', 'A Roda', 'Montra Final']);
});

test('a game saved under other rules is not offered to continue', async ({ page }) => {
  await page.goto('/');
  await button(page, /^Começar/).click();
  await enter(page, 'Ana');
  await useSetup(page, { preset: 'miudos' });
  await page.reload();
  await expect(button(page, /Continuar o jogo/)).toHaveCount(0);
  await expect(button(page, /^Começar/)).toBeVisible();
});
