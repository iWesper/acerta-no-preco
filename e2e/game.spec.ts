import { expect, test, type Page } from '@playwright/test';

/**
 * Collects anything that went wrong in the page. Missing sound files are
 * expected (every cue falls back to a synthesised sound), so those 404s are ignored.
 */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const missingSound = msg.text().startsWith('Failed to load resource') && /\/(local\/)?sfx\//.test(msg.location().url);
    const missingLocal = msg.text().startsWith('Failed to load resource') && /\/local\//.test(msg.location().url);
    if (!missingSound && !missingLocal) errors.push(msg.text());
  });
  return errors;
}

const button = (page: Page, name: RegExp) => page.getByRole('button', { name });

async function enter(page: Page, ...values: string[]): Promise<void> {
  for (const value of values) {
    await page.locator('#entry').fill(value);
    await page.locator('#entry').press('Enter');
  }
}

/** From the title screen to the open bids of the first prize. */
async function openFirstRound(page: Page, names: string[]): Promise<void> {
  await button(page, /^Começar/).click();
  await enter(page, ...names);
  await button(page, /Apresentar o prémio/).click();
  // The curtain closes and reopens on the prize; the game ignores input until it is fully open.
  await expect(page.locator('#curtain')).toHaveAttribute('class', 'closed', { timeout: 10_000 });
  await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
  await button(page, /Abrir os lances/).click();
}

test('title screen shows the game, the credit and the version', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle('Acerta no Preço!');
  await expect(page.getByRole('heading', { name: 'Acerta no Preço!' })).toBeVisible();
  await expect(page.getByText(/^Criado por Luís Costa/)).toBeVisible();
  await expect(page.locator('.version')).toHaveText(/^v\d+\.\d+\.\d+ · /);
  expect(errors).toEqual([]);
});

test('the credit links to who made the game, and Enter on it does not start the show', async ({ page, context }) => {
  await context.route(/luiscosta\.dev/, (route) => route.fulfill({ body: '' }));
  await page.goto('/');
  const link = page.getByRole('link', { name: 'Luís Costa' });
  await expect(link).toHaveAttribute('href', 'https://luiscosta.dev');
  await expect(link).toHaveAttribute('target', '_blank');

  await link.focus();
  const opened = context.waitForEvent('page');
  await page.keyboard.press('Enter');
  await opened;
  // Starting the show takes the title screen away within half a second; give it a second.
  await page.waitForTimeout(1000);
  // Still on the title screen: the key opened the link and nothing else.
  await expect(button(page, /^Começar/)).toBeVisible();
  await expect(page.locator('#entry-label')).toBeHidden();
});

test('a round goes from the call to the winner @core', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await openFirstRound(page, ['Ana', 'Rui', 'Zé']);
  await enter(page, '5,00', '1,00', '3,00');
  await button(page, /Revelar o preço/).click();

  // Closest without going over the first default prize (12,49 €) is Ana's 5,00 €.
  const board = page.locator('.board.win');
  await expect(board).toBeVisible({ timeout: 15_000 });
  await expect(board).toContainText('12,49 €');
  await expect(board).toContainText('Ana');
  await expect(button(page, /Próximo prémio/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('when every bid is over, the price stays secret and they bid again', async ({ page }) => {
  await page.goto('/');
  await openFirstRound(page, ['Ana', 'Rui', 'Zé']);
  await enter(page, '20,00', '30,00', '40,00');
  await button(page, /Revelar o preço/).click();

  await expect(page.getByText('Todos acima!', { exact: true })).toBeVisible();
  await expect(page.locator('.board')).not.toContainText('12,49');
  await button(page, /Novos lances/).click();
  await expect(page.locator('#entry')).toBeFocused();
});

test('a bid that repeats an earlier one is refused', async ({ page }) => {
  await page.goto('/');
  await openFirstRound(page, ['Ana', 'Rui', 'Zé']);
  await enter(page, '5,00', '5,00');
  // Still waiting for Rui's bid: the duplicate was not taken.
  await expect(page.locator('#entry-label')).toHaveText('Lance de Rui');
});

test('a reload mid-game offers to continue where it stopped', async ({ page }) => {
  await page.goto('/');
  await button(page, /^Começar/).click();
  await enter(page, 'Ana', 'Rui');
  await page.reload();

  await button(page, /Continuar o jogo/).click();
  await expect(page.locator('.pod-name').first()).toHaveText('Ana');
  await expect(page.locator('#entry-label')).toHaveText('Concorrente 3');
});

test('undo takes back the last step', async ({ page }) => {
  await page.goto('/');
  await button(page, /^Começar/).click();
  await enter(page, 'Ana', 'Rui');
  await button(page, /Desfazer/).click();
  await expect(page.locator('#entry-label')).toHaveText('Concorrente 2');
});
