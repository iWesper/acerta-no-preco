import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: RegExp) => page.getByRole('button', { name });

/** Page errors, ignoring the missing optional files the game is built to do without. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const optional = msg.text().startsWith('Failed to load resource') && /\/(local\/|sfx\/)/.test(msg.location().url);
    if (!optional) errors.push(msg.text());
  });
  return errors;
}

/** Presents the first prize of a one-prize show and waits for the curtain to open on it. */
async function present(page: Page, prize: Record<string, unknown>): Promise<void> {
  await page.addInitScript((p) => {
    const settings = { preset: 'miudos', contestantsPerRound: 2, prizes: [p] };
    localStorage.setItem('acerta-no-preco:setup', JSON.stringify({ app: 'acerta-no-preco', version: 1, settings }));
  }, prize);
  await page.goto('/');
  await button(page, /^Começar/).click();
  for (const name of ['Ana', 'Rui']) {
    await page.locator('#entry').fill(name);
    await page.locator('#entry').press('Enter');
  }
  await button(page, /Apresentar o prémio/).click();
  await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
}

/** A small photo, drawn in the browser so no image file is needed. */
async function drawPhoto(page: Page): Promise<string> {
  await page.goto('/');
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 48;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#d62828';
    ctx.fillRect(0, 0, 64, 48);
    return c.toDataURL('image/jpeg');
  });
}

for (const model of ['basket', 'envelope']) {
  test(`the ${model} model stands on the pedestal`, async ({ page }) => {
    const errors = watchErrors(page);
    await present(page, { name: 'Prémio', price: 10, model });
    await expect(button(page, /Abrir os lances/)).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('a prize photo is shown on the pedestal', async ({ page }) => {
  const errors = watchErrors(page);
  const photo = await drawPhoto(page);
  await present(page, { name: 'Bicicleta', price: 120, model: 'gift', photo });
  await expect(page.locator('.prize-name')).toHaveText('Bicicleta');
  await expect(button(page, /Abrir os lances/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a photo that cannot be loaded falls back to the model', async ({ page }) => {
  const errors = watchErrors(page);
  await present(page, { name: 'Bicicleta', price: 120, model: 'basket', photo: 'local/prizes/nao-existe.jpg' });
  await expect(button(page, /Abrir os lances/)).toBeVisible();
  expect(errors).toEqual([]);
});
