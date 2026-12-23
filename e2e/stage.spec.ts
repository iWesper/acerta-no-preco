import { expect, test, type Page } from '@playwright/test';

/** Opens the game with a show already under way, as if the page had been reloaded. */
async function resume(page: Page, state: object, perRound = 3) {
  await page.addInitScript(([saved, n]) => {
    localStorage.setItem('acerta-no-preco:setup', JSON.stringify({ app: 'acerta-no-preco', version: 1, settings: { contestantsPerRound: n } }));
    localStorage.setItem('acerta-no-preco', JSON.stringify(saved));
  }, [state, perRound] as const);
  await page.goto('/');
  await page.getByRole('button', { name: /^Continuar o jogo/ }).click();
  await expect(page.locator('.trail')).toBeVisible();
}

const wheel = { step: 'intro', order: [], idx: 0, spins: {}, tb: {}, tiebreak: false, finalists: [] };
const PLAYERS = ['Ana', 'Rui', 'Marta', 'Zé', 'Bia'];
const round = (step: string, n = 3) => ({
  phase: 'round', players: PLAYERS.slice(0, n), roundIdx: 0, wheel, wheelIds: [], winners: [],
  round: { step, playerIds: PLAYERS.slice(0, n).map((_, i) => i), bids: [], winnerId: null },
});

for (const n of [2, 3, 5]) {
  test(`the corner tools stay clear of ${n} contestants`, async ({ page }) => {
    await resume(page, round('showcase', n), n);
    // An undo to offer, so all three tools are there.
    await page.getByRole('button', { name: /Abrir os lances/ }).click();
    await expect(page.getByRole('button', { name: /Desfazer/ })).toBeVisible();
    const tools = (await page.locator('#tools').boundingBox())!;
    const first = (await page.locator('.pod').first().boundingBox())!;
    const last = (await page.locator('.pod').last().boundingBox())!;
    expect(tools.x + tools.width).toBeLessThanOrEqual(first.x);
    expect(last.x + last.width).toBeLessThanOrEqual(1280);
  });
}

test('the corner tools work from the keyboard, even while a name is being typed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Começar/ }).click();
  const entry = page.locator('#entry');
  await entry.fill('Ana');
  await entry.press('Enter');
  await expect(page.locator('.pod-name').first()).toHaveText('Ana');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Desfazer/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.pod-name').first()).toHaveText('?');

  // Typing goes straight back to the name.
  await page.keyboard.type('Rui');
  await expect(entry).toHaveValue('Rui');
});

test('N starts a new game, and only when pressed twice', async ({ page }) => {
  await resume(page, round('showcase'));
  await page.keyboard.press('n');
  await expect(page.getByRole('button', { name: /Apagar o jogo/ })).toBeVisible();
  await expect(page.locator('.trail')).toBeVisible();
  await page.keyboard.press('n');
  await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
});

test('what happens on stage is announced to screen readers', async ({ page }) => {
  await resume(page, round('showcase'));
  const live = page.getByRole('status');
  await expect(live).toContainText('Balão de Natal');
  await page.keyboard.press('Enter');
  for (const bid of ['5,00', '1,00', '3,00']) {
    await page.locator('#entry').fill(bid);
    await page.locator('#entry').press('Enter');
  }
  await expect(live).toHaveText('Marta: 3,00 €');
  await page.keyboard.press('Enter');
  await expect(live).toHaveText('O preço: 12,49 €. Ganhou: Ana.', { timeout: 15_000 });
});

test('there is no score on the wheel before the first spin lands', async ({ page }) => {
  await resume(page, { ...round('result'), phase: 'wheel', wheelIds: [0, 1, 2], wheel: { ...wheel, order: [0, 1, 2] } });
  await page.keyboard.press('Enter');
  await expect(page.locator('.turn-total')).toHaveText('—');
  await expect(page.getByRole('status')).toContainText('Ana');
});

test('with reduced motion there is no confetti', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await resume(page, { ...round('bids'), round: { step: 'bids', playerIds: [0, 1, 2], bids: [500, 100, 300], winnerId: null } });
  await page.keyboard.press('Enter');
  await expect(page.locator('.board.win')).toBeVisible({ timeout: 15_000 });
  // The canvas is only given its size by a burst; until then it keeps the browser's default.
  expect(await page.locator('#confetti').evaluate((c: HTMLCanvasElement) => c.width)).toBe(300);
});
