import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { CalendarEvent } from '../src/domain/types';
import { openCalendar, readStoredEvents } from './helpers';

// Chrome destroys the popup page when the user clicks away; a reload is the
// closest equivalent in a browser test.
async function reopenPopup(page: Page) {
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Pocket Calendar', exact: true }),
  ).toBeVisible();
}

async function navigate(page: Page, name: string) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name, exact: true })
    .click();
}

const exam: CalendarEvent = {
  id: 'exam',
  title: 'Biology exam',
  date: '2026-11-02',
  time: '09:00',
  course: 'Biology',
};

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
});

test('reopens on the page and calendar view that were open', async ({
  page,
}) => {
  await openCalendar(page);
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  for (const name of ['Classes', 'Backup', 'Import syllabus']) {
    await navigate(page, name);
    await reopenPopup(page);
    await expect(
      page.getByRole('navigation').getByRole('button', { name, exact: true }),
    ).toHaveAttribute('aria-current', 'page');
  }
  await navigate(page, 'Calendar');
  await reopenPopup(page);
  await expect(
    page.getByRole('button', { name: 'Week', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('keeps an unsaved new event and its day until it is saved', async ({
  page,
}) => {
  await openCalendar(page);
  await page.locator('.calendar-days [data-date="2026-11-10"]').click();
  await page.getByLabel('Title').fill('Group project meeting');
  await page.getByLabel('Time (optional)').fill('14:30');
  await page.getByLabel('Class or category').fill('History');

  await reopenPopup(page);
  await expect(page.locator('.day-editor h2')).toContainText('Nov 10');
  await expect(page.getByLabel('Title')).toHaveValue('Group project meeting');
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-11-10',
  );
  await expect(page.getByLabel('Time (optional)')).toHaveValue('14:30');
  await expect(page.getByLabel('Class or category')).toHaveValue('History');

  await page.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Event saved');
  expect(await readStoredEvents(page)).toEqual([
    expect.objectContaining({ title: 'Group project meeting' }),
  ]);
  await reopenPopup(page);
  await expect(page.getByLabel('Title')).toHaveValue('');
});

test('drops a draft the user abandoned by picking another day', async ({
  page,
}) => {
  await openCalendar(page);
  await page.getByLabel('Title').fill('Abandoned idea');
  await page.locator('.calendar-days [data-date="2026-11-10"]').click();
  await expect(page.getByLabel('Title')).toHaveValue('');
  await reopenPopup(page);
  await expect(page.getByLabel('Title')).toHaveValue('');
});

test('keeps unsaved edits to an existing event', async ({ page }) => {
  await openCalendar(page, [exam]);
  await page.getByRole('button', { name: 'Edit Biology exam' }).click();
  await page.getByLabel('Title').fill('Biology final exam');

  await reopenPopup(page);
  await expect(
    page.getByRole('heading', { name: 'Edit event', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveValue('Biology final exam');
  expect(await readStoredEvents(page)).toEqual([exam]);

  await page.getByRole('button', { name: 'Cancel edit' }).click();
  await reopenPopup(page);
  await expect(page.getByLabel('Title')).toHaveValue('');
  await expect(
    page.getByRole('heading', { name: 'Add an event', exact: true }),
  ).toBeVisible();
});

test('keeps an unfinished syllabus import and forgets it once imported', async ({
  page,
}) => {
  await openCalendar(page);
  await navigate(page, 'Import syllabus');
  await page.getByLabel('Class name', { exact: true }).fill('History 202');
  await page.getByLabel('Year for dates without a year').fill('2027');
  await page.getByLabel('Numeric dates').selectOption('dmy');
  await page
    .getByLabel('Or paste syllabus text')
    .fill('March 3 Midterm exam\nMarch 17 Research paper due');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await expect(page.locator('.candidate')).toHaveCount(2);
  await page
    .getByLabel('Event title 1', { exact: true })
    .fill('Midterm (chapters 1-6)');
  await page.locator('.candidate').nth(1).getByRole('checkbox').uncheck();

  await reopenPopup(page);
  await expect(
    page
      .getByRole('navigation')
      .getByRole('button', { name: 'Import syllabus', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('Class name', { exact: true })).toHaveValue(
    'History 202',
  );
  await expect(page.getByLabel('Year for dates without a year')).toHaveValue(
    '2027',
  );
  await expect(page.getByLabel('Numeric dates')).toHaveValue('dmy');
  await expect(page.getByLabel('Or paste syllabus text')).toHaveValue(
    /Research paper due/,
  );
  await expect(page.locator('.candidate')).toHaveCount(2);
  await expect(page.getByLabel('Event title 1', { exact: true })).toHaveValue(
    'Midterm (chapters 1-6)',
  );
  await expect(
    page.locator('.candidate').nth(1).getByRole('checkbox'),
  ).not.toBeChecked();

  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('1 events added');
  await reopenPopup(page);
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  await navigate(page, 'Import syllabus');
  await expect(page.getByLabel('Class name', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Or paste syllabus text')).toHaveValue('');
});
