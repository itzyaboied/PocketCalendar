import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { CalendarEvent } from '../src/domain/types';
import { openCalendar, readStoredEvents } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
});

function day(page: Page, date: string) {
  return page.locator(`.calendar-days [data-date="${date}"]`);
}

const dentist: CalendarEvent = {
  id: 'dentist',
  title: 'Dentist',
  date: '2026-11-09',
  time: '09:00',
  course: '',
};

test('adds a weekly event with details that shows on every matching day', async ({
  page,
}) => {
  await openCalendar(page, [dentist]);
  await page.getByLabel('Title').fill('Biology lecture');
  await page.getByLabel('Time (optional)').fill('09:00');
  await page.getByLabel('Class or category').fill('Biology');
  await expect(page.getByLabel('Repeat until (optional)')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Repeat' }).selectOption('weekly');
  await expect(page.getByLabel('Starts on')).toHaveValue('2026-11-02');
  await page.getByLabel('Repeat until (optional)').fill('2026-11-23');
  await page
    .getByLabel('Details (optional)')
    .fill('Room 204\nBring the lab notebook');
  await page.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Event saved');

  // Stored once, with the new fields.
  expect(await readStoredEvents(page)).toEqual([
    dentist,
    expect.objectContaining({
      title: 'Biology lecture',
      date: '2026-11-02',
      details: 'Room 204\nBring the lab notebook',
      repeat: { frequency: 'weekly', until: '2026-11-23' },
    }),
  ]);

  // Mondays through Nov 23 are marked; the Monday after the end date is not.
  for (const date of ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23']) {
    await expect(day(page, date)).toHaveClass(/dot/);
  }
  await expect(day(page, '2026-11-30')).not.toHaveClass(/dot/);
  await expect(day(page, '2026-11-10')).not.toHaveClass(/dot/);
  await expect(page.locator('.calendar-main')).toContainText(
    '5 events this month',
  );

  // A later Monday lists it beside another event at the same time.
  await day(page, '2026-11-09').click();
  const list = page.locator('.day-events');
  await expect(list.locator('.event')).toHaveCount(2);
  await expect(list).toContainText('Every week until Nov 23, 2026');
  await expect(list).toContainText('Bring the lab notebook');
  await expect(list).toContainText('Dentist');

  // It survives reopening, and the Week view shows it on that Monday too.
  await page.reload();
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  await expect(
    page.locator('.agenda-day[data-date="2026-11-02"]'),
  ).toContainText('Biology lecture');
});

test('edits a repeating event from a later day without moving its start', async ({
  page,
}) => {
  const lecture: CalendarEvent = {
    id: 'lecture',
    title: 'Biology lecture',
    date: '2026-11-02',
    time: '09:00',
    course: 'Biology',
    repeat: { frequency: 'weekly' },
  };
  await openCalendar(page, [lecture]);
  await day(page, '2026-11-16').click();
  await page.getByRole('button', { name: 'Edit Biology lecture' }).click();
  await expect(page.getByLabel('Starts on')).toHaveValue('2026-11-02');
  await expect(page.getByRole('combobox', { name: 'Repeat' })).toHaveValue(
    'weekly',
  );
  await page.getByLabel('Details (optional)').fill('Moved to Room 110');
  await page.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Event saved');

  // Still on the day that was open, and the whole series changed.
  await expect(page.locator('.day-editor h2')).toContainText('Nov 16');
  await expect(page.locator('.day-events')).toContainText('Moved to Room 110');
  expect(await readStoredEvents(page)).toEqual([
    { ...lecture, details: 'Moved to Room 110' },
  ]);

  // Turning repeat off leaves a single event on its first date.
  await page.getByRole('button', { name: 'Edit Biology lecture' }).click();
  await page.getByRole('combobox', { name: 'Repeat' }).selectOption('none');
  await page.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.locator('.day-editor h2')).toContainText('Nov 2');
  await expect(day(page, '2026-11-16')).not.toHaveClass(/dot/);
  expect(await readStoredEvents(page)).toEqual([
    {
      id: 'lecture',
      title: 'Biology lecture',
      date: '2026-11-02',
      time: '09:00',
      course: 'Biology',
      details: 'Moved to Room 110',
    },
  ]);
});

test('rejects an end date before the start and shows repeats in Classes', async ({
  page,
}) => {
  await openCalendar(page, [
    {
      id: 'lab',
      title: 'Chem lab',
      date: '2026-11-04',
      time: '',
      course: 'Chemistry',
      details: 'Goggles required',
      repeat: { frequency: 'biweekly', until: '2026-12-16' },
    },
  ]);
  await page.getByLabel('Title').fill('Bad repeat');
  await page.getByRole('combobox', { name: 'Repeat' }).selectOption('daily');
  await page.getByLabel('Repeat until (optional)').evaluate((element) => {
    // Bypass the control's own minimum to exercise the app's validation.
    (element as HTMLInputElement).removeAttribute('min');
  });
  await page.getByLabel('Repeat until (optional)').fill('2026-10-30');
  await page.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.locator('.event-form [role="alert"]')).toContainText(
    'on or after the event date',
  );
  expect(await readStoredEvents(page)).toHaveLength(1);

  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Classes', exact: true })
    .click();
  const row = page.locator('.class-event', { hasText: 'Chem lab' });
  await expect(row).toContainText('Every 2 weeks until Dec 16, 2026');
  await expect(row).toContainText('Goggles required');
});
