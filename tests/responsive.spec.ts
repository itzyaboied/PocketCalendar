import { expect, test } from '@playwright/test';
import { openCalendar } from './helpers';

test('keeps calendar and import controls usable in a narrow preview', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openCalendar(page);
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
  const save = page.getByRole('button', { name: 'Save event', exact: true });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('narrow-calendar.png'),
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Import syllabus', exact: true })
    .click();
  await page.getByLabel('Class name', { exact: true }).fill('Biology');
  await page
    .getByLabel('Or paste syllabus text', { exact: true })
    .fill('November 12, 2026: Lab report');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Add selected events', exact: true }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
