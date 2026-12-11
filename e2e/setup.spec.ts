import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** The panel's accessible name is the title of the page it is on, so find it by its place. */
const panel = (page: Page) => page.locator('.panel');
const toast = (page: Page) => page.locator('.p-toast');

async function openPanel(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /^Personalizar/ }).click();
  await expect(panel(page)).toBeVisible();
}

test.describe('first visit', () => {
  // A browser that has never opened the game.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the show is ready to play, with a hint that it can be changed @core', async ({ page }) => {
    await page.goto('/');
    // No form in the way: the example plays as it is.
    await expect(panel(page)).toBeHidden();
    await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
    await expect(page.getByText(/^Isto é um exemplo\./)).toBeVisible();

    // Once Personalizar has been opened, the hint has done its job.
    await page.getByRole('button', { name: /^Personalizar/ }).click();
    await page.getByRole('button', { name: 'Feito' }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
    await expect(page.getByText(/^Isto é um exemplo\./)).toBeHidden();
  });
});

test('Personalizar changes the stage as you type, and keeps it @core', async ({ page }) => {
  await openPanel(page);
  await expect(page.getByRole('dialog', { name: 'Personalizar' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Personalizar' })).toBeFocused();
  await page.getByRole('button', { name: /^O evento/ }).click();
  await page.getByLabel('Como se chama a festa?').fill('Festa de Natal');
  // The stage is the preview: no save button, no reload.
  await expect(page.locator('#ui .occasion')).toHaveText('Festa de Natal');

  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.getByRole('button', { name: /^O evento/ })).toBeFocused();
  await expect(page.getByRole('button', { name: /^O evento/ })).toContainText('Festa de Natal');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(page.getByRole('button', { name: /^Personalizar/ })).toBeFocused();

  await page.reload();
  await expect(page.getByText('Festa de Natal')).toBeVisible();
});

test('the rules show the show in order, with a rough length', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^Como se joga/ }).click();
  await expect(page.locator('.order-preview li')).toHaveText(['1.º Prémio', '2.º Prémio', '3.º Prémio', 'A Roda', 'Montra Final']);
  await expect(page.locator('.order-preview p')).toHaveText('Cerca de 25 minutos.');

  await page.getByText('Miúdos', { exact: true }).click();
  await expect(page.locator('.order-preview li')).toHaveText(['1.º Prémio', '2.º Prémio', '3.º Prémio', '4.º Prémio']);
  await page.getByRole('button', { name: 'Menos concorrentes' }).click();
  await expect(page.locator('.p-stepper output')).toHaveText('2');

  await page.getByRole('button', { name: 'Feito' }).click();
  await page.getByRole('button', { name: /^Começar/ }).click();
  await expect(page.locator('.trail li')).toHaveText(['1.º Prémio', '2.º Prémio', '3.º Prémio', '4.º Prémio']);
});

test('a prize: the price stays hidden, and the pedestal follows the choice @core', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^Os prémios/ }).click();
  await expect(page.getByText(/^Os preços são segredo/)).toBeVisible();
  // The list never shows a price.
  await expect(page.locator('.p-prizes')).not.toContainText('12,49');

  await page.getByRole('button', { name: /^Balão de Natal/ }).click();
  const price = page.getByLabel('Preço verdadeiro (€)');
  await expect(price).toHaveClass(/masked/);
  await page.getByRole('button', { name: 'Mostrar' }).click();
  await expect(price).not.toHaveClass(/masked/);
  await expect(page.getByRole('button', { name: 'Esconder' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByLabel('Nome do prémio').fill('Cabaz de Natal');
  await expect(page.locator('#ui .prize-name')).toHaveText('Cabaz de Natal');
  await page.locator('.p-tile', { hasText: 'Cabaz' }).click();
  await expect(page.getByRole('radio', { name: 'Cabaz' })).toBeChecked();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.getByRole('button', { name: /^Cabaz de Natal/ })).toBeFocused();
});

test('the order changes with the keyboard as well as by dragging', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^Os prémios/ }).click();
  await page.getByRole('button', { name: 'Descer: Balão de Natal' }).click();
  await expect(page.locator('.p-prize-edit b')).toHaveText(['Suporte para Jogos', 'Balão de Natal', 'Travessa de Porcelana', 'Vinho Tinto Reserva']);
  await expect(page.getByRole('button', { name: 'Descer: Balão de Natal' })).toBeFocused();

  await page.locator('.p-prize').nth(3).dragTo(page.locator('.p-prize').nth(0));
  await expect(page.locator('.p-prize-edit b').first()).toHaveText('Vinho Tinto Reserva');
});

test('deleting a prize, or going back to the example, can be undone @core', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^Os prémios/ }).click();
  await page.getByRole('button', { name: /^Suporte para Jogos/ }).click();
  await page.getByRole('button', { name: 'Apagar este prémio' }).click();
  await expect(toast(page)).toContainText('«Suporte para Jogos» apagado.');
  await expect(page.locator('.p-prize')).toHaveCount(3);
  await toast(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('.p-prize')).toHaveCount(4);
  await expect(page.locator('.p-prize-edit b').nth(1)).toHaveText('Suporte para Jogos');

  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: /^O evento/ }).click();
  await page.getByLabel('Como se chama a festa?').fill('Magusto');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Repor o exemplo' }).click();
  await expect(page.locator('#ui .occasion')).toHaveText('Festa da Comunidade');
  await toast(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('#ui .occasion')).toHaveText('Magusto');
});

test('Começar finishes a half-written prize first, on the field that is missing @core', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^Os prémios/ }).click();
  await page.getByRole('button', { name: /Adicionar prémio/ }).click();
  await expect(page.getByLabel('Nome do prémio')).toBeFocused();
  await page.getByLabel('Nome do prémio').fill('Rifa');
  await page.getByRole('button', { name: 'Feito' }).click();

  // The show keeps the last complete setup; the half-written prize waits.
  await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /^Começar/ }).click();
  await expect(panel(page)).toBeVisible();
  const price = page.getByLabel('Preço verdadeiro (€)');
  await expect(price).toBeFocused();
  await expect(price).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#p-price-err')).toHaveText('Escreve um preço, por exemplo 12,50.');
  await price.fill('2');
  await expect(price).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.getByRole('button', { name: /^Os prémios/ })).toContainText('5 prémios');
});

test('with a game half played, the panel says what a change does to it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Começar/ }).click();
  await page.locator('#entry').fill('Ana');
  await page.locator('#entry').press('Enter');
  await page.reload();
  await expect(page.getByRole('button', { name: /^Continuar o jogo/ })).toBeVisible();

  await page.getByRole('button', { name: /^Personalizar/ }).click();
  await expect(panel(page)).toContainText('Há um jogo a meio.');
  // The name of the party doesn't touch the game…
  await page.getByRole('button', { name: /^O evento/ }).click();
  await page.getByLabel('Como se chama a festa?').fill('Magusto');
  await page.getByRole('button', { name: 'Feito' }).click();
  await expect(page.getByRole('button', { name: /^Continuar o jogo/ })).toBeVisible();

  // …but the rules do.
  await page.getByRole('button', { name: /^Personalizar/ }).click();
  await page.getByRole('button', { name: /^Como se joga/ }).click();
  await page.getByText('Rápido', { exact: true }).click();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(panel(page)).toContainText('o jogo a meio já não continua');
  await page.getByRole('button', { name: 'Feito' }).click();
  await expect(page.getByRole('button', { name: /^Continuar o jogo/ })).toBeHidden();
  await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
});

test('Ajuda shows the address to copy, and never opens an email app', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openPanel(page);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ajuda' }).click();
  await expect(page.getByRole('button', { name: 'Ajuda' })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('hello@luiscosta.dev')).toBeVisible();
  await page.getByRole('button', { name: 'Copiar' }).click();
  await expect(page.getByText('Copiado.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hello@luiscosta.dev');

  // Escape closes the help first, then the panel.
  await page.keyboard.press('Escape');
  await expect(page.getByText('hello@luiscosta.dev')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Ajuda' })).toBeFocused();
  await expect(panel(page)).toBeVisible();
});

test('the panel speaks the language chosen in it', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^O evento/ }).click();
  await page.getByLabel('Língua do jogo').selectOption('en');
  await expect(page.getByLabel('Game language')).toBeFocused();
  // The example follows the language until it is changed.
  await expect(page.getByLabel('What is the party called?')).toHaveValue('Community Party');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /^Start/ })).toBeVisible();
});

test('a setup saved to a file opens again, and opening can be undone', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: /^O evento/ }).click();
  await page.getByLabel('Como se chama a festa?').fill('Festa de Verão');
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: /^Ficheiro/ }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar num ficheiro' }).click();
  const saved = JSON.parse(await readFile((await (await download).path())!, 'utf8'));
  expect(saved).toMatchObject({ app: 'acerta-no-preco', version: 1, settings: { occasion: 'Festa de Verão', language: 'pt-PT' } });
  // Untouched example prizes stay out of the file, so they follow the language where it opens.
  expect(saved.settings.prizes).toBeUndefined();

  const file = { app: 'acerta-no-preco', version: 1, settings: { occasion: 'Arraial de Santo António', preset: 'rapido' } };
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Abrir um ficheiro' }).click();
  await (await chooser).setFiles({ name: 'festa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await expect(toast(page)).toContainText('Ficheiro aberto.');
  await expect(page.locator('#ui .occasion')).toHaveText('Arraial de Santo António');
  await toast(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('#ui .occasion')).toHaveText('Festa de Verão');

  const notes = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Abrir um ficheiro' }).click();
  await (await notes).setFiles({ name: 'notas.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(toast(page)).toContainText('Este ficheiro não é uma preparação do Acerta no Preço!');
});

test('Testar som e imagem shows the whole stage for a moment', async ({ page }) => {
  await openPanel(page);
  await page.getByRole('button', { name: 'Testar som e imagem' }).click();
  await expect(page.locator('html')).toHaveClass(/panel-testing/);
  await expect(panel(page)).toBeHidden();
  // Any key brings the panel back, on the same button.
  await page.keyboard.press('Shift');
  await expect(page.locator('html')).not.toHaveClass(/panel-testing/);
  await expect(page.getByRole('button', { name: 'Testar som e imagem' })).toBeFocused();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the panel fills the screen, and the eye shows the stage @core', async ({ page }) => {
    await openPanel(page);
    await page.getByRole('button', { name: /^Os prémios/ }).click();
    await page.getByRole('button', { name: 'Ver o palco' }).click();
    await expect(page.locator('html')).toHaveClass(/panel-peek/);
    const back = page.getByRole('button', { name: 'Voltar a personalizar' });
    await expect(back).toBeFocused();
    await back.click();
    await expect(page.getByRole('button', { name: 'Ver o palco' })).toBeFocused();
  });
});
