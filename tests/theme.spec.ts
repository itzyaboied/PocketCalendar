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
