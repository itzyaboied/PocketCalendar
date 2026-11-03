import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { CalendarEvent } from '../src/domain/types';
import { openCalendar, readStoredEvents } from './helpers';

type ViewName = 'Day' | 'Week' | 'Month' | 'Year';

const events: CalendarEvent[] = [
  {
    id: 'afternoon-lab',
    title: 'Chemistry lab',
    date: '2026-11-02',
    time: '14:00',
    course: 'Chemistry 201',
  },
  {
    id: 'all-day-paper',
    title: 'Research paper due',
    date: '2026-11-02',
    time: '',
    course: 'History 101',
  },
  {
    id: 'morning-exam',
    title: 'Biology exam',
    date: '2026-11-02',
    time: '09:30',
    course: 'Biology 101',
  },
  {
    id: 'wednesday-project',
    title: 'Project review',
    date: '2026-11-04',
    time: '11:00',
    course: 'Design 210',
  },
  {
    id: 'next-week',
    title: 'Next week appointment',
    date: '2026-11-09',
    time: '10:00',
    course: '',
  },
  {
    id: 'december-final',
    title: 'December final',
    date: '2026-12-01',
    time: '08:00',
    course: 'Biology 101',
  },
];

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
});

function viewControls(page: Page) {
  return page.getByRole('group', { name: 'Calendar view', exact: true });
}

async function switchView(page: Page, name: ViewName) {
  const button = viewControls(page).getByRole('button', {
    name,
    exact: true,
  });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

test('shows all-day and chronological day events with keyboard-operable view controls', async ({
  page,
}, testInfo) => {
  await openCalendar(page, events);
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
  await expect(
    viewControls(page).getByRole('button', { name: 'Month', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(viewControls(page).getByRole('button')).toHaveCount(4);

  await viewControls(page)
    .getByRole('button', { name: 'Day', exact: true })
    .focus();
  await page.keyboard.press('Space');
  await expect(
    viewControls(page).getByRole('button', { name: 'Day', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.agenda-day')).toHaveCount(1);
  await expect(page.locator('.agenda-day')).toHaveAttribute(
    'data-date',
    '2026-11-02',
  );
  await expect(page.locator('.agenda-event strong')).toHaveText([
    'Research paper due',
    'Biology exam',
    'Chemistry lab',
  ]);
  await expect(page.locator('.agenda-event-time')).toHaveText([
    'All day',
    /9:30\s*AM/,
    /2:00\s*PM/,
  ]);
  await expect(
    page.locator('.agenda-event[data-event-id="morning-exam"]'),
  ).toContainText('Biology 101');
  await expect(
    page.locator('.agenda-event[data-event-id="next-week"]'),
  ).toHaveCount(0);
  expect(
    await page.locator('.day-editor').evaluate((editor) => {
      const save = editor.querySelector('.event-form button[type="submit"]');
      return (
        save !== null &&
        save.getBoundingClientRect().bottom <=
          editor.getBoundingClientRect().bottom - 10
      );
    }),
    'The Save event button must fit without scrolling the populated editor',
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('day-agenda.png') });

  await page.getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.locator('.agenda-day')).toHaveAttribute(
    'data-date',
    '2026-11-03',
  );
  await expect(page.locator('.agenda-event')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous day', exact: true }).click();
  await expect(page.locator('.agenda-event')).toHaveCount(3);
  expect(await readStoredEvents(page)).toEqual(events);
});

test('groups a cross-month week by day and navigates by complete weeks', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-11-30T17:00:00Z'));
  const boundaryEvents: CalendarEvent[] = [
    {
      id: 'sunday-reading',
      title: 'Sunday reading',
      date: '2026-11-29',
      time: '',
      course: 'Literature',
    },
    {
      id: 'monday-lab',
      title: 'Monday lab',
      date: '2026-11-30',
      time: '10:00',
      course: 'Chemistry',
    },
    {
      id: 'december-paper',
      title: 'December paper',
      date: '2026-12-03',
      time: '15:00',
      course: 'History',
    },
    {
      id: 'following-sunday',
      title: 'Following Sunday',
      date: '2026-12-06',
      time: '',
      course: '',
    },
  ];
  await openCalendar(page, boundaryEvents);
  await switchView(page, 'Week');
  await expect(page.locator('.agenda-day')).toHaveCount(7);
  expect(
    await page
      .locator('.agenda-day')
      .evaluateAll((days) => days.map((day) => day.getAttribute('data-date'))),
  ).toEqual([
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ]);
  await expect(
    page.locator('.agenda-day[data-date="2026-12-03"] .agenda-event strong'),
  ).toHaveText('December paper');
  await expect(
    page.locator('.agenda-event[data-event-id="following-sunday"]'),
  ).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('week-agenda.png') });

  await page.getByRole('button', { name: 'Next week', exact: true }).click();
  await expect(page.locator('.agenda-day').first()).toHaveAttribute(
    'data-date',
    '2026-12-06',
  );
  await expect(page.locator('.agenda-event strong')).toHaveText(
    'Following Sunday',
  );
  await page
    .getByRole('button', { name: 'Previous week', exact: true })
    .click();
  await page
    .locator('.agenda-day[data-date="2026-12-03"]')
    .getByRole('button', { name: 'Thursday, December 3, 2026', exact: true })
    .click();
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-12-03',
  );
  await expect(
    viewControls(page).getByRole('button', { name: 'Week', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await switchView(page, 'Day');
  await expect(page.locator('.agenda-day')).toHaveAttribute(
    'data-date',
    '2026-12-03',
  );
  await expect(page.locator('.agenda-event strong')).toHaveText(
    'December paper',
  );
});

test('edits a different day directly from its week agenda without changing other saved events', async ({
  page,
}) => {
  await openCalendar(page, events);
  await switchView(page, 'Week');
  await page
    .locator('.agenda-event[data-event-id="wednesday-project"]')
    .getByRole('button', { name: 'Edit Project review', exact: true })
    .click();

  const form = page.locator('.event-form');
  await expect(form.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-11-04',
  );
  await expect(form.getByLabel('Title', { exact: true })).toHaveValue(
    'Project review',
  );
  await expect(form.getByLabel('Title', { exact: true })).toBeFocused();
  await form.getByLabel('Title', { exact: true }).fill('Final project review');
  await form.getByRole('button', { name: 'Save event', exact: true }).click();

  await expect(
    page.locator('.agenda-event[data-event-id="wednesday-project"] strong'),
  ).toHaveText('Final project review');
  const saved = await readStoredEvents(page);
  expect(saved).toHaveLength(events.length);
  expect(saved).toEqual(
    expect.arrayContaining(
      events.map((event) =>
        event.id === 'wednesday-project'
          ? { ...event, title: 'Final project review' }
          : event,
      ),
    ),
  );
});

test('keeps an unsaved draft across views and drills from a year into a month', async ({
  page,
}, testInfo) => {
  await openCalendar(page, events);
  const title = page
    .locator('.event-form')
    .getByLabel('Title', { exact: true });
  await title.fill('Unfinished assignment');
  for (const mode of ['Day', 'Week', 'Year', 'Month'] as const) {
    await switchView(page, mode);
    await expect(title).toHaveValue('Unfinished assignment');
  }

  await switchView(page, 'Year');
  await expect(page.locator('.year-view .year-month')).toHaveCount(12);
  await expect(
    page.getByRole('button', { name: 'November 2026, 5 events', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'December 2026, 1 event', exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('year-overview.png') });
  await page.getByRole('button', { name: 'Next year', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'January 2027, 0 events', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Previous year', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'December 2026, 1 event', exact: true })
    .click();
  await expect(
    viewControls(page).getByRole('button', { name: 'Month', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('heading', { name: 'December 2026', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-12-01',
  );
  await expect(title).toBeEmpty();
  expect(await readStoredEvents(page)).toEqual(events);
});

test('keeps all calendar views usable without horizontal overflow in a narrow preview', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openCalendar(page, events);
  for (const mode of ['Day', 'Week', 'Month', 'Year'] as const) {
    await switchView(page, mode);
    const save = page.getByRole('button', {
      name: 'Save event',
      exact: true,
    });
    await save.scrollIntoViewIfNeeded();
    await expect(save).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.evaluate(() => {
      for (const element of [document.body, document.getElementById('root')]) {
        if (element) element.scrollTop = 0;
      }
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: testInfo.outputPath(`narrow-${mode.toLowerCase()}.png`),
      fullPage: true,
    });
  }
});

test('displays the saved wall-clock time during a daylight-saving gap', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-03-08T16:00:00Z'));
  await openCalendar(page, [
    {
      id: 'dst-event',
      title: 'Saved early appointment',
      date: '2026-03-08',
      time: '02:30',
      course: '',
    },
  ]);
  await switchView(page, 'Day');
  await expect(page.locator('.agenda-event-time')).toHaveText(/2:30\s*AM/);
});

test('import resets an earlier agenda edit request along with the editor draft', async ({
  page,
}) => {
  await openCalendar(page, events);
  await switchView(page, 'Week');
  await page
    .locator('.agenda-event[data-event-id="wednesday-project"]')
    .getByRole('button', { name: 'Edit Project review', exact: true })
    .click();
  await page.getByRole('button', { name: 'Cancel edit', exact: true }).click();
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Import syllabus', exact: true })
    .click();
  await page.getByLabel('Class name', { exact: true }).fill('History');
  await page
    .getByLabel('Or paste syllabus text')
    .fill('November 5, 2026: Reading response');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.locator('.event-form h3')).toHaveText('Add an event');
  await expect(
    page.locator('.event-form').getByLabel('Title', { exact: true }),
  ).toBeEmpty();
  const saved = await readStoredEvents(page);
  expect(saved).toHaveLength(events.length + 1);
  expect(saved).toEqual(expect.arrayContaining(events));
});
