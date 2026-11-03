import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  installStorageMock,
  openCalendar,
  readStoredEvents,
  STORAGE_KEY,
} from './helpers';

test.use({
  viewport: { width: 760, height: 590 },
  locale: 'en-US',
  timezoneId: 'America/New_York',
});

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
});

async function expectSaveFitsEditor(page: Page) {
  await page.locator('.day-editor').evaluate((editor) => {
    editor.scrollTop = 0;
  });
  const saveBounds = await page
    .getByRole('button', { name: 'Save event', exact: true })
    .boundingBox();
  const editorBounds = await page.locator('.day-editor').boundingBox();
  expect(saveBounds).not.toBeNull();
  expect(editorBounds).not.toBeNull();
  if (saveBounds === null || editorBounds === null) {
    throw new Error('The event editor or Save event button is missing.');
  }

  expect(saveBounds.x).toBeGreaterThanOrEqual(editorBounds.x + 10);
  expect(saveBounds.y).toBeGreaterThanOrEqual(editorBounds.y + 10);
  expect(saveBounds.x + saveBounds.width).toBeLessThanOrEqual(
    editorBounds.x + editorBounds.width - 10,
  );
  expect(saveBounds.y + saveBounds.height).toBeLessThanOrEqual(
    editorBounds.y + editorBounds.height - 10,
  );
}

test('renders the full accessible month and fits the Chrome popup', async ({
  page,
}, testInfo) => {
  await openCalendar(page);

  await expect(
    page.getByRole('heading', { name: 'November 2026', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
  await expect(page.locator('.calendar-days button[tabindex="0"]')).toHaveCount(
    1,
  );
  await expect(
    page.locator('.calendar-days [data-date="2026-11-02"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.locator('.calendar-days [aria-current="date"]'),
  ).toHaveAttribute('data-date', '2026-11-02');

  await expectSaveFitsEditor(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('calendar-front-page.png'),
  });
});

test('moves keyboard selection across month boundaries with one calendar tab stop', async ({
  page,
}) => {
  await openCalendar(page);
  await page.locator('.calendar-days [data-date="2026-11-01"]').click();
  await page.keyboard.press('ArrowLeft');

  await expect(
    page.getByRole('heading', { name: 'October 2026', exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('.calendar-days [data-date="2026-10-31"]'),
  ).toBeFocused();
  await expect(page.locator('.calendar-days button[tabindex="0"]')).toHaveCount(
    1,
  );
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-10-31',
  );

  await page.keyboard.press('ArrowDown');
  await expect(
    page.locator('.calendar-days [data-date="2026-11-07"]'),
  ).toBeFocused();
  await expect(
    page.getByRole('heading', { name: 'November 2026', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Home');
  await expect(
    page.locator('.calendar-days [data-date="2026-11-01"]'),
  ).toBeFocused();
  await page.keyboard.press('End');
  await expect(
    page.locator('.calendar-days [data-date="2026-11-07"]'),
  ).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect(
    page.locator('.calendar-days [data-date="2026-12-07"]'),
  ).toBeFocused();
});

test('saves, reloads, edits, cancels, deletes and undoes an event', async ({
  page,
}, testInfo) => {
  await openCalendar(page);
  const form = page.locator('.event-form');

  await form.getByLabel('Title', { exact: true }).fill('Biology midterm');
  await form.getByLabel('Time (optional)', { exact: true }).fill('09:30');
  await form
    .getByLabel('Class or category', { exact: true })
    .fill('Biology 101');
  await form.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.locator('.event strong')).toHaveText('Biology midterm');
  await expect(page.locator('.event small')).toHaveText('09:30 · Biology 101');
  await expect(page.getByRole('status')).toContainText('saved');

  const originalEvents = await readStoredEvents(page);
  expect(originalEvents).toHaveLength(1);
  const originalId = originalEvents[0]?.id;
  expect(originalId).toBeTruthy();

  await page.reload();
  await expect(page.locator('.event strong')).toHaveText('Biology midterm');
  await page
    .getByRole('button', { name: 'Edit Biology midterm', exact: true })
    .click();
  await expect(form.getByLabel('Title', { exact: true })).toBeFocused();
  await form.getByLabel('Title', { exact: true }).fill('Discard this edit');
  await form.getByRole('button', { name: 'Cancel edit', exact: true }).click();
  await expect(form.getByLabel('Title', { exact: true })).toBeEmpty();
  await expect(page.locator('.event strong')).toHaveText('Biology midterm');

  await page
    .getByRole('button', { name: 'Edit Biology midterm', exact: true })
    .click();
  await form.getByLabel('Title', { exact: true }).fill('Biology final');
  await form.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.locator('.event strong')).toHaveText('Biology final');
  expect((await readStoredEvents(page))[0]?.id).toBe(originalId);
  await expectSaveFitsEditor(page);
  await page.screenshot({
    path: testInfo.outputPath('calendar-populated.png'),
  });

  await page
    .getByRole('button', { name: 'Delete Biology final', exact: true })
    .click();
  await expect(page.locator('.event')).toHaveCount(0);
  expect(await readStoredEvents(page)).toHaveLength(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.locator('.event strong')).toHaveText('Biology final');
  expect((await readStoredEvents(page))[0]?.id).toBe(originalId);

  await page.reload();
  await expect(page.locator('.event strong')).toHaveText('Biology final');
});

test('keeps drafts while browsing and switching tabs, and resets on Today or day selection', async ({
  page,
}) => {
  await openCalendar(page);
  const title = page
    .locator('.event-form')
    .getByLabel('Title', { exact: true });
  await title.fill('Unfinished assignment');

  await page
    .getByRole('button', { name: 'Previous month', exact: true })
    .click();
  await expect(title).toHaveValue('Unfinished assignment');
  await page.getByRole('button', { name: 'Next month', exact: true }).click();
  await expect(title).toHaveValue('Unfinished assignment');

  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Import syllabus', exact: true })
    .click();
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Calendar', exact: true })
    .click();
  await expect(title).toHaveValue('Unfinished assignment');

  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(title).toBeEmpty();
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-11-02',
  );
  await title.fill('Another draft');
  await page.locator('.calendar-days [data-date="2026-11-03"]').click();
  await expect(title).toBeEmpty();
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-11-03',
  );
});

test('supports all-day events and navigates to an explicitly chosen event date', async ({
  page,
}) => {
  await openCalendar(page);
  const form = page.locator('.event-form');
  await form.getByLabel('Title', { exact: true }).fill('Research paper');
  await form.getByLabel('Date', { exact: true }).fill('2027-01-15');
  await form.getByRole('button', { name: 'Save event', exact: true }).click();

  await expect(
    page.getByRole('heading', { name: 'January 2027', exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('.calendar-days [data-date="2027-01-15"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.event strong')).toHaveText('Research paper');
  await expect(page.locator('.event small')).toHaveText('All day');
  expect(await readStoredEvents(page)).toEqual([
    expect.objectContaining({
      title: 'Research paper',
      date: '2027-01-15',
      time: '',
      course: '',
    }),
  ]);
});

test('protects malformed stored data and can retry loading after it is repaired', async ({
  page,
}) => {
  const damagedData = {
    events: [{ id: 'damaged', title: 'Original event', date: 'invalid' }],
  };
  await installStorageMock(page, damagedData);
  await page.goto('/popup.html');

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Retry loading', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save event', exact: true }),
  ).toHaveCount(0);
  const originalData: unknown = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '{}') as unknown,
    STORAGE_KEY,
  );
  expect(originalData).toEqual(damagedData);

  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ events: [] }));
  }, STORAGE_KEY);
  await page
    .getByRole('button', { name: 'Retry loading', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Save event', exact: true }),
  ).toBeEnabled();
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
});

test('retains the event draft and saved state when a storage write fails', async ({
  page,
}) => {
  await openCalendar(page, [], { failWrites: true });
  const form = page.locator('.event-form');
  await form.getByLabel('Title', { exact: true }).fill('Keep my draft');
  await form.getByRole('button', { name: 'Save event', exact: true }).click();

  await expect(form.getByRole('alert')).toContainText('Storage write failed');
  await expect(form.getByLabel('Title', { exact: true })).toHaveValue(
    'Keep my draft',
  );
  await expect(
    form.getByRole('button', { name: 'Save event', exact: true }),
  ).toBeEnabled();
  await expect(page.locator('.event')).toHaveCount(0);
  expect(await readStoredEvents(page)).toHaveLength(0);
});
