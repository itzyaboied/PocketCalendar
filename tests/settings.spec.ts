import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { installStorageMock, openCalendar, STORAGE_KEY } from './helpers';

const gear = (page: Page) =>
  page.getByRole('button', { name: 'Settings', exact: true });
const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('button', { name, exact: true });

async function storedLabels(page: Page) {
  return page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      labels?: unknown;
    };
    return data.labels;
  }, STORAGE_KEY);
}

test('renames pages and labels from the header gear and keeps them', async ({
  page,
}) => {
  await openCalendar(page, [
    {
      id: 'lab',
      title: 'Chem lab',
      date: '2026-11-04',
      time: '',
      course: 'Chemistry',
    },
  ]);
  // The gear is an unframed icon at the far right of the header.
  const header = page.locator('.app-header');
  await expect(header.locator('button').last()).toHaveAccessibleName(
    'Settings',
  );
  const border = await gear(page).evaluate(
    (element) => getComputedStyle(element).borderTopStyle,
  );
  expect(border).toBe('none');

  await tab(page, 'Classes').click();
  await gear(page).click();
  await expect(gear(page)).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('heading', { name: 'Settings', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save names' })).toBeDisabled();

  // A preset fills the fields; nothing changes until saved.
  await page.getByRole('button', { name: 'Work', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Work', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Classes page', { exact: true })).toHaveValue(
    'Projects',
  );
  await expect(tab(page, 'Classes')).toBeVisible();

  // Edit one name by hand, with hidden characters that must be stripped.
  await page.getByLabel('Calendar page', { exact: true }).fill('  Plan​ner  ');
  await page.getByLabel('Backup page', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save names' }).click();
  await expect(page.getByRole('status')).toContainText('Names saved');
  await expect(page.getByLabel('Calendar page', { exact: true })).toHaveValue(
    'Planner',
  );
  await expect(page.getByLabel('Backup page', { exact: true })).toHaveValue(
    'Backup',
  );

  // Titles change everywhere.
  await expect(tab(page, 'Planner')).toBeVisible();
  await expect(tab(page, 'Import schedule')).toBeVisible();
  await expect(page.locator('.brand-subtitle')).toHaveText(
    'Your work, at a glance.',
  );
  expect(await storedLabels(page)).toMatchObject({
    tabCalendar: 'Planner',
    tabClasses: 'Projects',
  });

  // The gear closes Settings back to the page it was opened from.
  await gear(page).click();
  await expect(
    page.getByRole('heading', { name: 'Your projects', exact: true }),
  ).toBeVisible();
  await expect(tab(page, 'Projects')).toHaveAttribute('aria-current', 'page');

  await tab(page, 'Import schedule').click();
  await expect(
    page.getByRole('heading', { name: 'Import schedule dates' }),
  ).toBeVisible();
  await expect(page.getByLabel('Project name', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Project color', { exact: true })).toBeVisible();

  await tab(page, 'Projects').click();
  await page
    .locator('.class-event', { hasText: 'Chem lab' })
    .click({ button: 'right' });
  await expect(
    page.getByRole('menuitem', { name: 'Change project…' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  // Names survive reopening the popup.
  await page.reload();
  await expect(tab(page, 'Planner')).toBeVisible();
  await tab(page, 'Planner').click();
  await expect(
    page.getByLabel('Project or category', { exact: true }),
  ).toBeVisible();

  // Choosing School and saving restores every original name.
  await gear(page).click();
  await page.getByRole('button', { name: 'School', exact: true }).click();
  await page.getByRole('button', { name: 'Save names' }).click();
  await expect(tab(page, 'Calendar')).toBeVisible();
  await expect(tab(page, 'Classes')).toBeVisible();
  expect(await storedLabels(page)).toEqual({});
});

test('ignores tampered saved names and shows them only as text', async ({
  page,
}) => {
  await installStorageMock(page, {
    events: [],
    labels: {
      tabClasses: '<b>Courses</b>',
      tabImport: 'x'.repeat(500),
      subtitle: { toString: 'nope' },
      __proto__: { tabCalendar: 'Hacked' },
      tabBackup: '‮pukcaB',
    },
  });
  await page.goto('/popup.html');
  await expect(tab(page, '<b>Courses</b>')).toBeVisible();
  expect(await page.locator('.app-navigation b').count()).toBe(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { __pwned?: number }).__pwned,
    ),
  ).toBeUndefined();
  await expect(tab(page, 'Import syllabus')).toBeVisible();
  await expect(tab(page, 'Calendar')).toBeVisible();
  await expect(tab(page, 'pukcaB')).toBeVisible();
  await expect(page.locator('.brand-subtitle')).toHaveText(
    'Your semester, at a glance.',
  );
});

test('blocks a save that fails and keeps the typed names', async ({ page }) => {
  await installStorageMock(page, { events: [] }, { failWrites: true });
  await page.goto('/popup.html');
  await gear(page).click();
  await page.getByLabel('Classes page', { exact: true }).fill('Courses');
  await page.getByRole('button', { name: 'Save names' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Names could not be saved',
  );
  await expect(page.getByLabel('Classes page', { exact: true })).toHaveValue(
    'Courses',
  );
  await expect(tab(page, 'Classes')).toBeVisible();
});
