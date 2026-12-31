import { test, expect, type Page } from '@playwright/test';

async function register(page: Page) {
  const username = 'student' + Date.now();
  await page.goto('/register');
  await page.getByLabel('Имя пользователя').fill(username);
  await page.getByLabel('Email').fill(username + '@example.com');
  await page.getByLabel('Пароль').fill('TestPass123!');
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByRole('button', { name: username })).toBeVisible();
  return username;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cookie-consent', 'false'));
});

test('registration, checking an answer, and stored progress', async ({ page }) => {
  await register(page);
  await expect(page.getByText('Найдите значение 2 + 2')).toBeVisible();
  await page.getByPlaceholder('Ответ', { exact: true }).first().fill('4');
  await page.getByRole('button', { name: 'Проверить' }).first().click();
  await expect(page.getByText('✅ Верно!')).toBeVisible();
  await page.goto('/profile');
  await expect(page.getByText('100%', { exact: true })).toBeVisible();
  await expect(page.getByText('Ответ: 4')).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByText('Доступ только для администраторов')).toBeVisible();
});

test('mobile task bank and search', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Перейти к заданиям' }).click();
  await expect(page.getByText('Найдите значение 2 + 2')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.getByPlaceholder(/Поиск по тексту/).fill('аб');
  await page.getByRole('button', { name: 'Найти' }).click();
  await expect(page.getByText(/Минимальная длина/)).toBeVisible();
  await page.getByPlaceholder(/Поиск по тексту/).fill('Несуществующая');
  await page.getByRole('button', { name: 'Найти' }).click();
  await expect(page.getByText('Найдите значение 2 + 2')).toHaveCount(0);
  await page.goBack();
  await expect(page.getByText('Найдите значение 2 + 2')).toBeVisible();
});

test('a saved draft survives answer checks and logout clears private data', async ({
  page,
}) => {
  const username = await register(page);
  await page
    .getByRole('button', { name: /Решение/ })
    .first()
    .click();
  const draft = page.getByPlaceholder('Опишите ваше решение...');
  await draft.fill('Складываем два числа');
  await page.getByRole('button', { name: /Сохранить/ }).click();
  await expect(page.getByText('Решение сохранено!')).toBeVisible();
  await page.getByPlaceholder('Ответ', { exact: true }).first().fill('4');
  await page.getByRole('button', { name: 'Проверить' }).first().click();
  await expect(page.getByText('✅ Верно!')).toBeVisible();
  await page.reload();
  await expect(page.getByText('✅ Верно!')).toBeVisible();
  await page
    .getByRole('button', { name: /Решение/ })
    .first()
    .click();
  await expect(draft).toHaveValue('Складываем два числа');
  await page.getByRole('button', { name: /Нарисовать/ }).click();
  await expect(page.getByText('Доска для рисования')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.excalidraw canvas').first()).toBeVisible();
  await page.getByRole('button', { name: 'Отмена', exact: true }).first().click();
  await page.getByRole('button', { name: username }).click();
  await page.getByRole('menuitem', { name: 'Выйти' }).click();
  await expect(page.getByRole('link', { name: 'Войти' })).toBeVisible();
  await expect(draft).toHaveCount(0);
  await expect(page.getByText('✅ Верно!')).toHaveCount(0);
});

test('a guest is sent to login without opening the teacher dashboard', async ({
  page,
}) => {
  await page.goto('/teacher');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel('Имя пользователя')).toBeVisible();
});

test('wrong answer, correction and the resulting accuracy survive navigation', async ({
  page,
}) => {
  await register(page);
  const input = page.getByPlaceholder('Ответ', { exact: true });
  await input.fill('3');
  await input.press('Enter');
  await expect(page.getByText('❌ Неверно')).toBeVisible();
  await input.fill('4');
  await expect(page.getByText('❌ Неверно')).toHaveCount(0);
  await input.press('Enter');
  await expect(page.getByText('✅ Верно!')).toBeVisible();
  await page.goto('/profile');
  await expect(page.getByText('50%', { exact: true })).toBeVisible();
  await expect(page.getByText('Ответ: 3')).toBeVisible();
  await expect(page.getByText('Ответ: 4')).toBeVisible();
  await page.goto('/teacher');
  await expect(page).toHaveURL('http://localhost:3000/');
});

test('attachment persists across reload and is removed with a confirmed draft deletion', async ({
  page,
}) => {
  await register(page);
  const edit = page.getByRole('button', { name: /📝 Решение/ });
  await edit.click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Добавить картинку/ }).click();
  await (
    await chooser
  ).setFiles({
    name: 'proof.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('2+2=4'),
  });
  const file = page.getByRole('link', { name: /Текстовый файл/ });
  await expect(file).toBeVisible();
  const href = await file.getAttribute('href');
  expect(href).toMatch(/\/solutions\/files\/\d+$/);
  await page.reload();
  await edit.click();
  await expect(file).toHaveAttribute('href', href!);
  const download = await page.request.get(href!);
  expect(download.ok()).toBe(true);
  expect(await download.text()).toBe('2+2=4');
  const remove = page.getByRole('button', { name: 'Удалить решение' });
  await remove.click();
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(file).toBeVisible();
  await remove.click();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(page.getByText('Решение удалено')).toBeVisible();
  expect((await page.request.get(href!)).status()).toBe(404);
  await page.reload();
  await edit.click();
  await expect(page.getByPlaceholder('Опишите ваше решение...')).toBeVisible();
  await expect(file).toHaveCount(0);
});
