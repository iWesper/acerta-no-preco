import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Automated WCAG 2.2 AA checks (axe-core) on the screens an organizer or the hall sees.
 * They catch missing labels, broken ARIA and low contrast; they don't replace trying it
 * with a keyboard and a screen reader.
 */
async function expectAccessible(page: Page, include?: string) {
  let axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  if (include) axe = axe.include(include);
  const { violations } = await axe.analyze();
  // Each problem with where it is and why, so a failure says what to fix.
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id} at ${n.target.join(' ')}: ${n.any[0]?.message ?? v.help}`))).toEqual([]);
}

/** Contrast is measured on what's on screen: let entrances and fades finish first. */
async function settled(page: Page) {
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
  );
  await page.waitForTimeout(400);
}

async function enter(page: Page, ...values: string[]) {
  for (const value of values) {
    await page.locator('#entry').fill(value);
    await page.locator('#entry').press('Enter');
  }
}

test.describe('Personalizar', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the title screen on a first visit, with its hint', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/^Isto é um exemplo\./)).toBeVisible();
    await settled(page);
    await expectAccessible(page);
  });

  test('every page of the panel', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^Personalizar/ }).click();
    await settled(page);
    await expectAccessible(page, '.panel');
    await page.getByRole('button', { name: 'Ajuda' }).click();
    await settled(page);
    await expectAccessible(page, '.panel');
    await page.keyboard.press('Escape');

    for (const row of ['O evento', 'Como se joga', 'Os prémios', 'Ficheiro']) {
      await page.getByRole('button', { name: new RegExp(`^${row}`) }).click();
      await expect(page.getByRole('heading', { name: row })).toBeFocused();
      if (row === 'Como se joga') await page.getByText('Afinar as regras').click();
      await settled(page);
      await expectAccessible(page, '.panel');
      if (row === 'Os prémios') {
        await page.getByRole('button', { name: /Adicionar prémio/ }).click();
        // Leaving it unfinished, then coming back, shows what is missing.
        await page.getByRole('button', { name: 'Voltar' }).click();
        await page.locator('.p-prize-edit').last().click();
        await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
        await settled(page);
        await expectAccessible(page, '.panel');
        await page.getByRole('button', { name: 'Apagar este prémio' }).click();
      }
      await page.getByRole('button', { name: 'Voltar' }).click();
    }
  });
});

test('the stage, from the title screen to the winners', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'acerta-no-preco:setup',
      JSON.stringify({
        app: 'acerta-no-preco',
        version: 1,
        settings: { preset: 'miudos', contestantsPerRound: 2, prizes: [{ name: 'Bola', price: 10, model: 'gift' }, { name: 'Livro', price: 20, model: 'basket' }] },
      }),
    );
  });
  await page.goto('/');
  await settled(page);
  await expectAccessible(page);

  await page.getByRole('button', { name: /^Começar/ }).click();
  await settled(page);
  await expectAccessible(page);

  for (const [names, bids, next] of [
    [['Ana', 'Rui'], ['8,00', '10,50'], /Próximo prémio/],
    [['Bia', 'Zé'], ['19,00', '30,00'], /Ver os vencedores/],
  ] as const) {
    await enter(page, ...names);
    await page.getByRole('button', { name: /Apresentar o prémio/ }).click();
    await expect(page.locator('#curtain')).toHaveAttribute('class', 'closed', { timeout: 10_000 });
    await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
    await settled(page);
    await expectAccessible(page);
    await page.getByRole('button', { name: /Abrir os lances/ }).click();
    await enter(page, ...bids);
    await page.getByRole('button', { name: /Revelar o preço/ }).click();
    await expect(page.locator('.board.win')).toBeVisible({ timeout: 15_000 });
    await settled(page);
    await expectAccessible(page);
    await page.getByRole('button', { name: next }).click();
  }
  await expect(page.getByText('Parabéns!', { exact: true })).toBeVisible();
  await settled(page);
  await expectAccessible(page);
});

test('the wheel and the Montra Final', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    // The same spins every run, so the test always takes the same path.
    let seed = 7;
    Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    localStorage.setItem(
      'acerta-no-preco:setup',
      JSON.stringify({
        app: 'acerta-no-preco',
        version: 1,
        settings: {
          preset: 'classico',
          contestantsPerRound: 2,
          prizes: [
            { name: 'Bola', price: 10, model: 'gift' },
            { name: 'Livro', price: 20, model: 'basket' },
            { name: 'Viagem', price: 300, model: 'envelope' },
          ],
        },
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Começar/ }).click();
  for (const [names, bids] of [
    [['Ana', 'Rui'], ['8,00', '9,00']],
    [['Bia', 'Zé'], ['19,00', '18,00']],
  ] as const) {
    await enter(page, ...names);
    await page.getByRole('button', { name: /Apresentar o prémio/ }).click();
    await expect(page.locator('#curtain')).toHaveAttribute('class', 'closed', { timeout: 10_000 });
    await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
    await page.getByRole('button', { name: /Abrir os lances/ }).click();
    await enter(page, ...bids);
    await page.getByRole('button', { name: /Revelar o preço/ }).click();
    await expect(page.locator('.board.win')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: /Próximo prémio|Vamos à roda/ }).click();
  }

  // The wheel: check its first screen and a spin, then play it through to the final.
  await page.getByRole('button', { name: /Começar a roda/ }).click({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: /^Rodar!/ })).toBeVisible({ timeout: 15_000 });
  await settled(page);
  await expectAccessible(page);
  const step = page.getByRole('button', {
    name: /^(Rodar!|Ficar com \d+|Ver o resultado|Próximo concorrente|Começar o desempate|Montra Final!|Apresentar o prémio|Continuar)/,
  });
  for (let i = 0; i < 40 && !(await page.getByRole('button', { name: /Licita em 1.º/ }).isVisible()); i++) {
    // Presses are ignored while the curtain moves, so they would only be wasted.
    await expect(page.locator('#curtain')).toHaveAttribute('class', '', { timeout: 10_000 });
    await step.first().click({ timeout: 20_000 });
  }

  await expect(page.getByRole('button', { name: /Licita em 1.º/ })).toBeVisible();
  await settled(page);
  await expectAccessible(page);
});
