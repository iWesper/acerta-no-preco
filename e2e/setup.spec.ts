import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** Saving or resetting reloads the page: wait for the new page, so checks don't pass on the old one. */
async function reloads(page: Page, action: () => Promise<void>): Promise<void> {
  await Promise.all([page.waitForEvent('load'), action()]);
}

const guide = (page: Page) => page.getByRole('dialog', { name: 'Preparar o espetáculo' });

test.describe('first visit', () => {
  // A browser that has never opened the game.
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the guide opens, and Jogar já plays the example @core', async ({ page }) => {
    await page.goto('/');
    await expect(guide(page)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'O evento' })).toBeFocused();
    await page.getByRole('button', { name: 'Jogar já' }).click();
    await expect(guide(page)).toBeHidden();
    await expect(page.getByText('Festa da Comunidade')).toBeVisible();

    // Only once: the next visit goes straight to the show.
    await page.reload();
    await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
    await expect(guide(page)).toBeHidden();
  });

  test('Escape skips the guide too', async ({ page }) => {
    await page.goto('/');
    await expect(guide(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(guide(page)).toBeHidden();
    // Keys go back to the game.
    await page.keyboard.press('Enter');
    await expect(page.locator('#entry')).toBeVisible();
  });

  test('a guide the browser closes by itself still hands the game back', async ({ page }) => {
    // Before any click or key press, Chrome can close a dialog on Escape with no cancel event.
    await page.goto('/');
    await expect(guide(page)).toBeVisible();
    await page.evaluate(() => document.querySelector<HTMLDialogElement>('dialog.setup')!.close());
    await expect(guide(page)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/setup-open/);
    expect(await page.evaluate(() => localStorage.getItem('acerta-no-preco:welcomed'))).toBe('1');
    await page.keyboard.press('Enter');
    await expect(page.locator('#entry')).toBeVisible();
  });

  test('four steps set up a whole show @core', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Nome da festa').fill('Festa de Natal');
    await page.getByRole('button', { name: 'Seguinte' }).click();

    await expect(page.getByRole('heading', { name: 'As regras' })).toBeFocused();
    await page.getByText('Miúdos', { exact: true }).click();
    await page.getByRole('button', { name: 'Seguinte' }).click();

    await expect(page.getByText(/Os preços são segredo/)).toBeVisible();
    // Three prizes are enough for a show without a final.
    await page.getByRole('button', { name: /^Apagar: / }).last().click();
    await page.getByLabel('Nome do prémio').first().fill('Cabaz de Natal');
    await page.getByLabel('Preço verdadeiro (€)').first().fill('24,90');
    await page.getByLabel('No pedestal').first().selectOption('basket');
    await page.getByRole('button', { name: 'Seguinte' }).click();

    await expect(page.getByRole('heading', { name: 'Está pronto' })).toBeFocused();
    await expect(page.locator('.s-summary')).toContainText('Festa de Natal');
    await expect(page.locator('.s-summary')).toContainText('Miúdos');
    await expect(page.locator('.s-summary')).toContainText('3 prémios');
    await reloads(page, () => guide(page).getByRole('button', { name: 'Começar' }).click());

    await expect(page.getByText('Festa de Natal')).toBeVisible();
    await expect(guide(page)).toBeHidden();
    await page.getByRole('button', { name: /^Começar/ }).click();
    await expect(page.locator('.trail li')).toHaveText(['1.º Prémio', '2.º Prémio', '3.º Prémio']);
  });

  test('a prize without a name or price stops the guide, on that field', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Seguinte' }).click();
    await page.getByRole('button', { name: 'Seguinte' }).click();
    await page.getByRole('button', { name: /Adicionar prémio/ }).click();
    const name = page.locator('#s-p4-name');
    await expect(name).toBeFocused();
    await page.getByRole('button', { name: 'Seguinte' }).click();

    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute('aria-invalid', '');
    await expect(page.locator('#s-p4-name-err')).toHaveText('Escreve o nome do prémio.');
    await expect(page.locator('#s-p4-price-err')).toHaveText('Escreve um preço, por exemplo 12,50.');
    await name.pressSequentially('Rifa');
    await expect(name).not.toHaveAttribute('aria-invalid');
    await expect(page.locator('#s-p4-name-err')).toHaveText('');
  });

  test('a setup file opened in the guide brings the whole show', async ({ page }) => {
    await page.goto('/');
    const file = {
      app: 'acerta-no-preco',
      version: 1,
      settings: { occasion: 'Arraial de Santo António', preset: 'rapido' },
    };
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Abrir um ficheiro' }).click();
    await (await chooser).setFiles({ name: 'festa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });

    await expect(page.getByRole('heading', { name: 'Está pronto' })).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Ficheiro aberto. Revê e guarda.');
    await expect(page.locator('.s-summary')).toContainText('Arraial de Santo António');
    await expect(page.locator('.s-summary')).toContainText('Rápido');
    await reloads(page, () => guide(page).getByRole('button', { name: 'Começar' }).click());
    await expect(page.getByText('Arraial de Santo António')).toBeVisible();
  });

  test('a file that is not a setup says so', async ({ page }) => {
    await page.goto('/');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Abrir um ficheiro' }).click();
    await (await chooser).setFiles({ name: 'notas.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await expect(page.getByRole('status')).toHaveText('Este ficheiro não é uma preparação do Acerta no Preço!');
    await expect(page.getByRole('heading', { name: 'O evento' })).toBeVisible();
  });
});

test('Preparar changes the show, and Repor tudo brings the example back @core', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Começar/ })).toBeVisible();
  await page.keyboard.press('p');
  await expect(guide(page)).toBeVisible();
  // Every section on one page, with the file options and the help link.
  for (const name of ['O evento', 'As regras', 'Os prémios', 'Ficheiro']) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Ajuda e sugestões' }).first()).toHaveAttribute('href', /^mailto:/);

  // Cancel leaves everything as it was.
  await page.getByLabel('Nome da festa').fill('Não guardar isto');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(guide(page)).toBeHidden();
  await expect(page.getByText('Festa da Comunidade')).toBeVisible();

  await page.getByRole('button', { name: /^Preparar/ }).click();
  await page.getByLabel('Nome da festa').fill('Magusto');
  await reloads(page, () => page.getByRole('button', { name: 'Guardar', exact: true }).click());
  await expect(page.getByText('Magusto', { exact: true })).toBeVisible();

  await page.keyboard.press('p');
  await page.getByRole('button', { name: 'Repor tudo' }).click();
  // Armed for a few seconds, with the focus kept on it, so Enter confirms.
  const confirm = page.getByRole('button', { name: /Clica outra vez/ });
  await expect(confirm).toBeFocused();
  await reloads(page, () => page.keyboard.press('Enter'));
  await expect(page.getByText('Festa da Comunidade')).toBeVisible();
});

test('the setup speaks the language chosen in it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Preparar/ }).click();
  await page.getByLabel('Língua do jogo').selectOption('en');
  await expect(page.getByRole('dialog', { name: 'Set up the show' })).toBeVisible();
  await expect(page.getByLabel('Game language')).toBeFocused();
  // The example follows the language until it is changed.
  await expect(page.getByLabel('Name of the party')).toHaveValue('Community Party');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: /^Start/ })).toBeVisible();
});

test('Guardar num ficheiro saves everything, ready to open elsewhere', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Preparar/ }).click();
  await page.getByLabel('Nome da festa').fill('Festa de Verão');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar num ficheiro' }).click();
  const file = JSON.parse(await readFile((await (await download).path())!, 'utf8'));
  expect(file).toMatchObject({ app: 'acerta-no-preco', version: 1, settings: { occasion: 'Festa de Verão', language: 'pt-PT' } });
  // Untouched example prizes stay out of the file, so they follow the language where it opens.
  expect(file.settings.prizes).toBeUndefined();
});
