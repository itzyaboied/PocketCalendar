import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installStorageMock, openCalendar, STORAGE_KEY } from './helpers';

test.use({ viewport: { width: 760, height: 590 } });

function paperColor(page: Page) {
  return page.evaluate(
    () => getComputedStyle(document.documentElement).backgroundColor,
  );
}

async function storedTheme(page: Page) {
  return page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      theme?: unknown;
    };
    return data.theme;
  }, STORAGE_KEY);
}

test('changes the theme from the header on every page and keeps it after reopening', async ({
  page,
}) => {
  await openCalendar(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');

  for (const tab of ['Import syllabus', 'Backup', 'Classes', 'Calendar']) {
    await page
      .getByRole('navigation')
      .getByRole('button', { name: tab, exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Change theme', exact: true }),
    ).toBeVisible();
  }

  await page.getByRole('button', { name: 'Change theme', exact: true }).click();
  const options = page.getByRole('group', { name: 'Change theme' });
  await expect(options).toBeInViewport({ ratio: 1 });
  await options.getByText('Midnight', { exact: true }).click();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');
  expect(await paperColor(page)).toBe('rgb(20, 27, 43)');
  expect(await storedTheme(page)).toBe('midnight');
  await expect(options.getByRole('radio', { name: 'Midnight' })).toBeChecked();

  await page.keyboard.press('Escape');
  await expect(options).toBeHidden();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight');
  expect(await paperColor(page)).toBe('rgb(20, 27, 43)');
});

test('ignores an unknown saved theme and keeps the current one when saving fails', async ({
  page,
}) => {
  await installStorageMock(
    page,
    { events: [], theme: 'neon' },
    { failWrites: true },
  );
  await page.goto('/popup.html');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');

  await page.getByRole('button', { name: 'Change theme', exact: true }).click();
  await page.getByText('Forest', { exact: true }).click();

  await expect(page.getByRole('status')).toContainText(
    'Could not change theme',
  );
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');
  expect(await storedTheme(page)).toBe('neon');
});

async function chooseColor(page: Page, label: string, color: string) {
  // Exercise the native control's change event without opening an OS color dialog.
  const input = page.getByLabel(label, { exact: true });
  await input.evaluate((element, value) => {
    if (!(element instanceof HTMLInputElement))
      throw new Error('Missing color input');
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    );
    descriptor?.set?.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, color);
  await expect(input).toHaveValue(color);
}

async function openThemes(page: Page) {
  await page.getByRole('button', { name: 'Change theme', exact: true }).click();
  return page.getByRole('group', { name: 'Change theme' });
}

test('creates, previews, edits, and deletes a custom theme', async ({
  page,
}) => {
  await openCalendar(page);
  let options = await openThemes(page);
  await page.getByRole('button', { name: 'Create custom theme…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Create custom theme' });
  await expect(dialog).toBeVisible();
  await expect(options).toBeHidden();

  // A name is required, and the colors preview live behind the dialog.
  await dialog.getByRole('button', { name: 'Save theme' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Enter a theme name');
  await chooseColor(page, 'Accent color', '#a8500f');
  await chooseColor(page, 'Background color', '#fdf6e3');
  expect(await paperColor(page)).toBe('rgb(253, 246, 227)');

  // Cancel returns to the saved theme without storing anything.
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');
  expect(await paperColor(page)).toBe('rgb(255, 255, 255)');
  expect(await storedTheme(page)).toBeUndefined();

  await openThemes(page);
  await page.getByRole('button', { name: 'Create custom theme…' }).click();
  await dialog.getByLabel('Theme name').fill('Autumn notes');
  await chooseColor(page, 'Accent color', '#a8500f');
  await chooseColor(page, 'Background color', '#fdf6e3');
  await dialog.getByRole('button', { name: 'Save theme' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Autumn notes');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'custom');
  expect(await paperColor(page)).toBe('rgb(253, 246, 227)');
  expect(await storedTheme(page)).toMatch(/^custom:/);

  // It is listed, selected, and still applied after the popup reopens.
  await page.reload();
  expect(await paperColor(page)).toBe('rgb(253, 246, 227)');
  options = await openThemes(page);
  await expect(
    options.getByRole('radio', { name: 'Autumn notes' }),
  ).toBeChecked();

  // Built-in themes still work, and switching back restores the custom colors.
  await options.getByText('Midnight', { exact: true }).click();
  expect(await paperColor(page)).toBe('rgb(20, 27, 43)');
  await options.getByText('Autumn notes', { exact: true }).click();
  expect(await paperColor(page)).toBe('rgb(253, 246, 227)');

  // Edit to a dark background: text flips to light automatically.
  await page.getByRole('button', { name: 'Edit Autumn notes' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit custom theme' });
  await expect(editor.getByLabel('Theme name')).toHaveValue('Autumn notes');
  await editor.getByLabel('Theme name').fill('Night notes');
  await chooseColor(page, 'Background color', '#101418');
  await editor.getByRole('button', { name: 'Save theme' }).click();
  await expect(editor).toBeHidden();
  expect(await paperColor(page)).toBe('rgb(16, 20, 24)');
  expect(
    await page.evaluate(() => getComputedStyle(document.body).colorScheme),
  ).toBe('dark');

  // Deleting the theme in use falls back to the default look.
  await openThemes(page);
  await page.getByRole('button', { name: 'Edit Night notes' }).click();
  await editor.getByRole('button', { name: 'Delete theme' }).click();
  await expect(editor).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');
  expect(await paperColor(page)).toBe('rgb(255, 255, 255)');
  options = await openThemes(page);
  await expect(options.getByText('Night notes')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');
});
