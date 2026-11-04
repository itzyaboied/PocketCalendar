import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { CalendarEvent, ClassDefinition } from '../src/domain/types';
import {
  installStorageMock,
  openCalendar,
  readStoredEvents,
  STORAGE_KEY,
} from './helpers';

const biology: CalendarEvent = {
  id: 'existing-biology',
  title: 'Biology exam',
  date: '2026-11-02',
  time: '09:00',
  course: 'Biology',
};

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
});

async function navigate(page: Page, name: string) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name, exact: true })
    .click();
}

async function chooseColor(input: Locator, color: string) {
  // Exercise the native control's change event without opening an OS color dialog.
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

async function storedClasses(page: Page) {
  return page.evaluate((key) => {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}') as {
      classes?: ClassDefinition[];
    };
    return data.classes ?? [];
  }, STORAGE_KEY);
}

function syllabusPdf(): Buffer {
  const content =
    'BT /F1 12 Tf 50 740 Td (November 2 2026 Imported exam) Tj ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${content}endstream`,
  ];
  let document = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(document, 'ascii'));
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(document, 'ascii');
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(document, 'ascii');
}

for (const source of ['pasted text', 'TXT', 'PDF'] as const) {
  test(`requires a class for ${source} and persists the chosen import color`, async ({
    page,
  }, testInfo) => {
    await openCalendar(page);
    await navigate(page, 'Import syllabus');
    const course = page.getByLabel('Class name', { exact: true });
    await expect(course).toHaveAttribute('required', '');
    await expect(course).not.toHaveAttribute('aria-invalid', 'true');
    if (source === 'pasted text') {
      await page
        .getByLabel('Or paste syllabus text')
        .fill('November 2 2026 Imported exam');
    } else {
      await page.getByLabel('Choose syllabus', { exact: true }).setInputFiles({
        name: `schedule.${source.toLowerCase()}`,
        mimeType: source === 'PDF' ? 'application/pdf' : 'text/plain',
        buffer:
          source === 'PDF'
            ? syllabusPdf()
            : Buffer.from('November 2 2026 Imported exam'),
      });
      await expect(page.getByLabel('Or paste syllabus text')).toHaveValue(
        /Imported exam/,
      );
    }
    await page.getByRole('button', { name: 'Find dates', exact: true }).click();
    await expect(course).toHaveAttribute('aria-invalid', 'true');
    await expect(course).toBeFocused();
    await expect(page.locator('.candidate')).toHaveCount(0);
    expect(await readStoredEvents(page)).toEqual([]);
    if (source === 'pasted text') {
      await page.locator('.view[data-view="import"]').evaluate((view) => {
        view.scrollTop = 0;
      });
      await page.screenshot({
        path: testInfo.outputPath('import-required-error.png'),
      });
    }
    await course.fill('   ');
    await page.getByRole('button', { name: 'Find dates', exact: true }).click();
    await expect(page.locator('.candidate')).toHaveCount(0);

    await course.fill('  Biology  ');
    await expect(course).not.toHaveAttribute('aria-invalid', 'true');
    await chooseColor(
      page.getByLabel('Class color', { exact: true }),
      '#a83c72',
    );
    if (source === 'pasted text') {
      await page.locator('.view[data-view="import"]').evaluate((view) => {
        view.scrollTop = 0;
      });
      await page.screenshot({
        path: testInfo.outputPath('import-class-color.png'),
      });
    }
    await page.getByRole('button', { name: 'Find dates', exact: true }).click();
    await expect(page.locator('.candidate')).toHaveCount(1);
    if (source === 'pasted text') {
      const reviewedTitle = page.getByLabel('Event title 1', { exact: true });
      await reviewedTitle.fill('Reviewed exam title');
      await reviewedTitle.press('Enter');
      await expect(reviewedTitle).toHaveValue('Reviewed exam title');
      await reviewedTitle.fill('Imported exam');
    }
    await chooseColor(
      page.getByLabel('Class color', { exact: true }),
      '#147a67',
    );
    await expect(page.locator('.candidate')).toHaveCount(1);
    await page
      .getByRole('button', { name: 'Add selected events', exact: true })
      .click();
    await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
    expect(await readStoredEvents(page)).toEqual([
      expect.objectContaining({ course: 'Biology', title: 'Imported exam' }),
    ]);
    expect(await storedClasses(page)).toEqual([
      { name: 'Biology', color: '#147a67' },
    ]);
    await page.reload();
    await expect(page.locator('.class-marker')).toHaveCount(1);
    await expect(page.locator('.class-marker path[stroke]')).toHaveAttribute(
      'stroke',
      '#147a67',
    );
  });
}

test('groups existing classes and unassigned events and persists a recolor without changing events', async ({
  page,
}, testInfo) => {
  const events = [
    biology,
    {
      ...biology,
      id: 'second-biology',
      title: 'Biology lab',
      course: ' biology ',
    },
    { ...biology, id: 'history', title: 'History paper', course: 'History' },
    { ...biology, id: 'unassigned', title: 'Personal appointment', course: '' },
  ];
  await openCalendar(page, events);
  await navigate(page, 'Classes');
  await expect(page.locator('.class-group')).toHaveCount(3);
  const biologyGroup = page.locator('.class-group[data-class-key="biology"]');
  await expect(biologyGroup.locator('.class-event')).toHaveCount(2);
  await expect(
    page.locator('.class-group[data-class-key=""] .class-event strong'),
  ).toHaveText('Personal appointment');
  await chooseColor(
    biologyGroup.getByLabel('Color for Biology', { exact: true }),
    '#b63f41',
  );
  await biologyGroup
    .getByRole('button', { name: 'Save color for Biology', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Color saved');
  expect(await readStoredEvents(page)).toEqual(events);
  await page.screenshot({ path: testInfo.outputPath('classes-groups.png') });
  await page.reload();
  await expect(
    page.locator('.class-marker[data-class-key="biology"] path[stroke]'),
  ).toHaveAttribute('stroke', '#b63f41');
  await navigate(page, 'Import syllabus');
  await page.getByLabel('Class name', { exact: true }).fill(' BIOLOGY ');
  await expect(page.getByLabel('Class color', { exact: true })).toHaveValue(
    '#b63f41',
  );
  expect(await readStoredEvents(page)).toEqual(events);
});

test('preserves saved colors and event data when recoloring fails', async ({
  page,
}) => {
  await installStorageMock(
    page,
    {
      events: [biology],
      classes: [{ name: 'Biology', color: '#284cc2' }],
    },
    { failWrites: true },
  );
  await page.goto('/popup.html');
  await navigate(page, 'Classes');
  await chooseColor(
    page.getByLabel('Color for Biology', { exact: true }),
    '#ffffff',
  );
  await page
    .getByRole('button', { name: 'Save color for Biology', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'Color could not be saved',
  );
  await expect(
    page.getByLabel('Color for Biology', { exact: true }),
  ).toHaveValue('#ffffff');
  expect(await storedClasses(page)).toEqual([
    { name: 'Biology', color: '#284cc2' },
  ]);
  expect(await readStoredEvents(page)).toEqual([biology]);
});

test('exports class colors and restores new classes while keeping current colors', async ({
  page,
}) => {
  await installStorageMock(page, {
    events: [biology],
    classes: [{ name: 'Biology', color: '#284cc2' }],
  });
  await page.goto('/popup.html');
  await navigate(page, 'Backup');
  const pendingDownload = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Download JSON backup', exact: true })
    .click();
  const download = await pendingDownload;
  const path = await download.path();
  if (!path) throw new Error('Missing downloaded backup');
  expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({
    version: 1,
    events: [biology],
    classes: [{ name: 'Biology', color: '#284cc2' }],
  });
  await page.getByLabel('Restore JSON backup', { exact: true }).setInputFiles({
    name: 'class-colors.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        events: [{ ...biology, title: 'History seminar', course: 'History' }],
        classes: [
          { name: 'Biology', color: '#ffffff' },
          { name: 'History', color: '#a83c72' },
        ],
      }),
    ),
  });
  await expect(page.getByRole('status')).toContainText('1 events restored');
  expect(await storedClasses(page)).toEqual([
    { name: 'Biology', color: '#284cc2' },
    { name: 'History', color: '#a83c72' },
  ]);
  expect(await readStoredEvents(page)).toEqual([
    biology,
    expect.objectContaining({ title: 'History seminar', course: 'History' }),
  ]);
});

test('keeps the Classes tab and color controls usable in a narrow preview', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openCalendar(page, [biology]);
  await navigate(page, 'Classes');
  await expect(
    page.getByLabel('Color for Biology', { exact: true }),
  ).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('classes-narrow.png') });
  await navigate(page, 'Import syllabus');
  await page.getByLabel('Class name', { exact: true }).fill('Biology');
  await expect(
    page.getByLabel('Class color', { exact: true }),
  ).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => {
    for (const element of [document.body, document.getElementById('root')]) {
      if (element) element.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: testInfo.outputPath('import-class-narrow.png'),
  });
});

const history: CalendarEvent = {
  ...biology,
  id: 'history',
  title: 'History paper',
  date: '2026-11-05',
  time: '',
  course: 'History',
};
const biologyLab: CalendarEvent = {
  ...biology,
  id: 'biology-lab',
  title: 'Biology lab',
  date: '2026-11-03',
};

async function openClasses(page: Page, events: CalendarEvent[]) {
  await installStorageMock(page, {
    events,
    classes: [
      { name: 'Biology', color: '#284cc2' },
      { name: 'History', color: '#a83c72' },
    ],
  });
  await page.goto('/popup.html');
  await navigate(page, 'Classes');
}

function group(page: Page, key: string) {
  return page.locator(`.class-group[data-class-key="${key}"]`);
}

async function openMenu(page: Page, title: string) {
  await page
    .locator('.class-event', { hasText: title })
    .first()
    .click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
}

test('deletes a whole class with its events and undoes it', async ({
  page,
}) => {
  await openClasses(page, [biology, biologyLab, history]);
  await group(page, 'biology')
    .getByRole('button', { name: 'Delete class Biology' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Delete class?' });
  await expect(dialog).toContainText('all 2 events');
  await dialog.getByRole('button', { name: 'Delete class' }).click();
  await expect(group(page, 'biology')).toHaveCount(0);
  expect(await readStoredEvents(page)).toEqual([history]);
  expect(await storedClasses(page)).toEqual([
    { name: 'History', color: '#a83c72' },
  ]);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(group(page, 'biology').locator('.class-event')).toHaveCount(2);
  expect(await storedClasses(page)).toContainEqual({
    name: 'Biology',
    color: '#284cc2',
  });
});

test('clears every event in a class but keeps the class', async ({ page }) => {
  await openClasses(page, [biology, biologyLab, history]);
  await group(page, 'biology')
    .getByRole('button', { name: 'Clear all events in Biology' })
    .click();
  await page
    .getByRole('dialog', { name: 'Clear class events?' })
    .getByRole('button', { name: 'Clear events' })
    .click();
  await expect(group(page, 'biology')).toContainText(
    'No events in this class.',
  );
  expect(await readStoredEvents(page)).toEqual([history]);
  expect(await storedClasses(page)).toHaveLength(2);
});

test('edits and deletes a single event from its class card', async ({
  page,
}) => {
  await openClasses(page, [biology, biologyLab]);
  await page.getByRole('button', { name: 'Edit Biology lab' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit event' });
  await dialog.getByLabel('Title').fill('Biology lab report');
  await dialog.getByRole('button', { name: 'Save event' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(group(page, 'biology')).toContainText('Biology lab report');
  await page.getByRole('button', { name: 'Delete Biology exam' }).click();
  await expect(group(page, 'biology').locator('.class-event')).toHaveCount(1);
  expect(await readStoredEvents(page)).toEqual([
    { ...biologyLab, title: 'Biology lab report' },
  ]);
});

test('right-click changes an event class and keeps its other fields', async ({
  page,
}) => {
  await openClasses(page, [biology, history]);
  await openMenu(page, 'Biology exam');
  await page.getByRole('menuitem', { name: 'Change class…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change class' });
  await dialog
    .getByLabel('Destination class')
    .selectOption({ label: 'History' });
  await dialog.getByRole('button', { name: 'Move event' }).click();
  await expect(group(page, 'history').locator('.class-event')).toHaveCount(2);
  expect(await readStoredEvents(page)).toContainEqual({
    ...biology,
    course: 'History',
  });
});

test('right-click quick actions postpone, make all-day, duplicate and show in calendar', async ({
  page,
}) => {
  await openClasses(page, [biology]);
  await openMenu(page, 'Biology exam');
  await page.getByRole('menuitem', { name: 'Postpone 1 week' }).click();
  await expect(page.getByRole('status')).toContainText('Nov 9, 2026');
  await openMenu(page, 'Biology exam');
  await page.getByRole('menuitem', { name: 'Make all-day' }).click();
  await expect(page.getByRole('status')).toContainText('all-day');
  expect(await readStoredEvents(page)).toEqual([
    { ...biology, date: '2026-11-09', time: '' },
  ]);
  await openMenu(page, 'Biology exam');
  await expect(
    page.getByRole('menuitem', { name: 'Make all-day' }),
  ).toHaveCount(0);
  await page.getByRole('menuitem', { name: 'Duplicate event' }).click();
  await expect(group(page, 'biology').locator('.class-event')).toHaveCount(2);
  await openMenu(page, 'Biology exam');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await openMenu(page, 'Biology exam');
  await page.getByRole('menuitem', { name: 'Show in calendar' }).click();
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  await expect(page.locator('.day-events')).toContainText('Biology exam');
});
