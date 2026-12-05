import { readFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { CalendarEvent } from '../src/domain/types';
import { openCalendar, readStoredEvents as storedEvents } from './helpers';

const existingEvent: CalendarEvent = {
  id: 'legacy-event',
  title: 'Existing exam',
  date: '2026-11-02',
  time: '09:00',
  course: 'Biology',
};

async function openImport(page: Page) {
  await page
    .getByRole('button', { name: 'Import syllabus', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Import syllabus dates' }),
  ).toBeVisible();
}

/** Small real PDF with an accurate cross-reference table, generated without test dependencies. */
function syllabusPdf(text: string): Buffer {
  const escapedText = text.replace(/([\\()])/g, '\\$1');
  const content = text ? `BT /F1 12 Tf 50 740 Td (${escapedText}) Tj ET\n` : '';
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

  const xrefOffset = Buffer.byteLength(document, 'ascii');
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(document, 'ascii');
}

test('reviews and corrects MDY candidates, deselects events, and skips repeat imports', async ({
  page,
}, testInfo) => {
  await openCalendar(page);
  await openImport(page);
  await page.getByLabel('Class name', { exact: true }).fill('History 202');
  await page.getByLabel('Year for dates without a year').fill('2031');
  await page
    .getByLabel('Or paste syllabus text')
    .fill('10/28 Midterm\n11/12 Paper\n12/03 Optional meeting');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();

  await expect(page.locator('.candidate')).toHaveCount(3);
  await expect(
    page.getByLabel('Date for candidate 1', { exact: true }),
  ).toHaveValue('2031-10-28');
  await expect(
    page.locator('.candidate').first().locator('small'),
  ).toContainText('10/28 Midterm');
  await page
    .getByRole('button', { name: 'Clear selection', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Add selected events', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Select all', exact: true }).click();

  async function correctReview() {
    await page
      .getByLabel('Event title 1', { exact: true })
      .fill('Corrected midterm');
    await page
      .getByLabel('Date for candidate 1', { exact: true })
      .fill('2031-10-29');
    await page
      .getByRole('checkbox', { name: 'Include Optional meeting', exact: true })
      .uncheck();
  }

  await correctReview();
  await page.locator('.import-review').scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('import-review.png') });
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  await expect.poll(() => storedEvents(page)).toHaveLength(2);
  expect(await storedEvents(page)).toEqual([
    expect.objectContaining({
      title: 'Corrected midterm',
      date: '2031-10-29',
      time: '',
      course: 'History 202',
    }),
    expect.objectContaining({
      title: 'Paper',
      date: '2031-11-12',
      time: '',
      course: 'History 202',
    }),
  ]);

  await openImport(page);
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await correctReview();
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  await expect(page.getByRole('status')).toContainText(/duplicates? skipped/i);
  expect(await storedEvents(page)).toHaveLength(2);
});

test('preserves the selected day and clears the unsaved editor after importing', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
  await openCalendar(page);
  await page.locator('.calendar-days [data-date="2026-11-12"]').click();
  const form = page.locator('.event-form');
  await form.getByLabel('Title', { exact: true }).fill('Unfinished draft');
  await form.getByLabel('Time (optional)', { exact: true }).fill('10:15');
  await form
    .getByLabel('Class or category', { exact: true })
    .fill('Draft course');

  await openImport(page);
  await page.getByLabel('Class name', { exact: true }).fill('History');
  await page
    .getByLabel('Or paste syllabus text')
    .fill('2026-11-20 Imported assignment');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();

  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'November 2026', exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('.calendar-days [data-date="2026-11-12"]'),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(form.getByLabel('Date', { exact: true })).toHaveValue(
    '2026-11-12',
  );
  await expect(form.getByLabel('Title', { exact: true })).toBeEmpty();
  await expect(form.getByLabel('Time (optional)', { exact: true })).toBeEmpty();
  await expect(
    form.getByLabel('Class or category', { exact: true }),
  ).toBeEmpty();
  expect(await storedEvents(page)).toEqual([
    expect.objectContaining({
      title: 'Imported assignment',
      date: '2026-11-20',
    }),
  ]);
});

test('uses DMY and fallback years while respecting explicit years', async ({
  page,
}) => {
  await openCalendar(page);
  await openImport(page);
  await page.getByLabel('Class name', { exact: true }).fill('History');
  await page.getByLabel('Year for dates without a year').fill('2032');
  await page
    .getByRole('combobox', { name: 'Numeric dates', exact: true })
    .selectOption('dmy');
  await page
    .getByLabel('Or paste syllabus text')
    .fill('03/04 Quiz\nApril 15 2033 Essay');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await expect(
    page.getByLabel('Date for candidate 1', { exact: true }),
  ).toHaveValue('2032-04-03');
  await expect(
    page.getByLabel('Date for candidate 2', { exact: true }),
  ).toHaveValue('2033-04-15');
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  expect((await storedEvents(page)).map((event) => event.date)).toEqual([
    '2032-04-03',
    '2033-04-15',
  ]);
});

test('keeps import drafts across tabs and clears review when source settings change', async ({
  page,
}) => {
  await openCalendar(page);
  await openImport(page);
  await page.getByLabel('Class name', { exact: true }).fill('Chemistry');
  await page.getByLabel('Year for dates without a year').fill('2030');
  await page.getByLabel('Or paste syllabus text').fill('10/28 Lab report');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page
    .getByLabel('Event title 1', { exact: true })
    .fill('Reviewed lab report');

  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  await openImport(page);
  await expect(page.getByLabel('Class name', { exact: true })).toHaveValue(
    'Chemistry',
  );
  await expect(page.getByLabel('Or paste syllabus text')).toHaveValue(
    '10/28 Lab report',
  );
  await expect(page.getByLabel('Event title 1', { exact: true })).toHaveValue(
    'Reviewed lab report',
  );

  await page.getByLabel('Class name', { exact: true }).fill('Chemistry 2');
  await expect(page.locator('.candidate')).toHaveCount(0);
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page.getByLabel('Year for dates without a year').fill('2031');
  await expect(page.locator('.candidate')).toHaveCount(0);
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Numeric dates', exact: true })
    .selectOption('dmy');
  await expect(page.locator('.candidate')).toHaveCount(0);
  await page
    .getByRole('combobox', { name: 'Numeric dates', exact: true })
    .selectOption('mdy');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page.getByLabel('Or paste syllabus text').fill('11/12 Final report');
  await expect(page.locator('.candidate')).toHaveCount(0);
  expect(await storedEvents(page)).toEqual([]);
});

test('validates every selected import before saving and preserves a failed review', async ({
  page,
}) => {
  await openCalendar(page, [existingEvent]);
  await openImport(page);
  await page.getByLabel('Class name', { exact: true }).fill('History');
  await page
    .getByLabel('Or paste syllabus text')
    .fill('2026-11-03 Valid task\n2026-11-04 Needs a title');
  await page.getByRole('button', { name: 'Find dates', exact: true }).click();
  await page.getByLabel('Event title 2', { exact: true }).fill('');
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Nothing imported.');
  await expect(page.locator('.candidate')).toHaveCount(2);
  expect(await storedEvents(page)).toEqual([existingEvent]);

  await page
    .getByLabel('Event title 2', { exact: true })
    .fill('Corrected task');
  await page
    .getByRole('button', { name: 'Add selected events', exact: true })
    .click();
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  expect(await storedEvents(page)).toHaveLength(3);
});

for (const extension of ['txt', 'pdf'] as const) {
  test(`reads an actual uploaded ${extension.toUpperCase()} syllabus locally`, async ({
    page,
  }) => {
    await openCalendar(page);
    await openImport(page);
    await page.getByLabel('Class name', { exact: true }).fill('Biology');
    const text = 'October 28 2026 - Uploaded midterm';
    await page.getByLabel('Choose syllabus', { exact: true }).setInputFiles({
      name: `schedule.${extension}`,
      mimeType: extension === 'pdf' ? 'application/pdf' : 'text/plain',
      buffer: extension === 'pdf' ? syllabusPdf(text) : Buffer.from(text),
    });
    await expect(page.getByLabel('Or paste syllabus text')).toHaveValue(
      /October 28 2026.*Uploaded midterm/,
    );
    await expect(
      page.getByRole('button', { name: 'Find dates', exact: true }),
    ).toBeEnabled();
    await page.getByRole('button', { name: 'Find dates', exact: true }).click();
    await expect(
      page.getByLabel('Date for candidate 1', { exact: true }),
    ).toHaveValue('2026-10-28');
    await expect(page.getByLabel('Event title 1', { exact: true })).toHaveValue(
      'Uploaded midterm',
    );
    await page
      .getByRole('button', { name: 'Add selected events', exact: true })
      .click();
    await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
    expect(await storedEvents(page)).toEqual([
      expect.objectContaining({
        title: 'Uploaded midterm',
        date: '2026-10-28',
        time: '',
      }),
    ]);
  });
}

test('reports a PDF without readable text and permits retry', async ({
  page,
}) => {
  await openCalendar(page);
  await openImport(page);
  await page.getByLabel('Choose syllabus', { exact: true }).setInputFiles({
    name: 'blank.pdf',
    mimeType: 'application/pdf',
    buffer: syllabusPdf(''),
  });
  await expect(page.getByRole('status')).toContainText(/no readable text/i);
  await expect(
    page.getByRole('button', { name: 'Find dates', exact: true }),
  ).toBeEnabled();
  await expect(page.getByLabel('Or paste syllabus text')).toBeEnabled();
  await expect(page.getByLabel('Choose syllabus', { exact: true })).toHaveValue(
    '',
  );
  expect(await storedEvents(page)).toEqual([]);
});

test('downloads a compatible version 1 JSON backup', async ({ page }) => {
  await openCalendar(page, [existingEvent]);
  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  const pendingDownload = page.waitForEvent('download');
  await page
    .getByRole('button', { name: 'Download JSON backup', exact: true })
    .click();
  const download = await pendingDownload;
  expect(download.suggestedFilename()).toMatch(
    /^pocket-calendar-\d{4}-\d{2}-\d{2}\.json$/,
  );
  const path = await download.path();
  if (!path) throw new Error('The browser did not produce a backup file.');
  const backup: unknown = JSON.parse(await readFile(path, 'utf8'));
  expect(backup).toEqual({ version: 1, events: [existingEvent] });
});

test('restores legacy backups, preserves existing IDs, and skips duplicate identities', async ({
  page,
}) => {
  await openCalendar(page, [existingEvent]);
  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  const newEvent = {
    id: 'old-backup-id',
    title: 'Restored report',
    date: '2026-12-01',
    time: '',
    course: 'History',
  };
  const backup = {
    version: 1,
    events: [
      {
        ...existingEvent,
        id: 'different-id',
        title: ' EXISTING EXAM ',
        course: 'biology',
      },
      newEvent,
      { ...newEvent, title: 'restored report', course: 'history' },
    ],
  };

  async function uploadBackup() {
    await page
      .getByLabel('Restore JSON backup', { exact: true })
      .setInputFiles({
        name: 'legacy-backup.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(backup)),
      });
    await expect(page.getByRole('status')).toContainText(/restored/i);
    await expect(
      page.getByLabel('Restore JSON backup', { exact: true }),
    ).toBeEnabled();
  }

  await uploadBackup();
  const restored = await storedEvents(page);
  expect(restored).toHaveLength(2);
  expect(restored[0]).toEqual(existingEvent);
  expect(restored[1]).toMatchObject({ ...newEvent, id: expect.any(String) });
  expect(restored[1]?.id).not.toBe('old-backup-id');

  await uploadBackup();
  expect(await storedEvents(page)).toEqual(restored);
  await page.reload();
  // The popup reopens on the page that was open.
  await expect(page.locator('.view[data-view="backup"]')).toBeVisible();
  expect(await storedEvents(page)).toEqual(restored);
});

test('rejects invalid restore atomically without overwriting saved events', async ({
  page,
}) => {
  await openCalendar(page, [existingEvent]);
  await page.getByRole('button', { name: 'Backup', exact: true }).click();
  await page.getByLabel('Restore JSON backup', { exact: true }).setInputFiles({
    name: 'invalid-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        events: [
          {
            title: 'Would otherwise be valid',
            date: '2026-12-01',
            time: '',
            course: '',
          },
          {
            title: 'Impossible date',
            date: '2026-02-30',
            time: '',
            course: '',
          },
        ],
      }),
    ),
  });
  await expect(page.getByRole('status')).toContainText('Could not restore:');
  expect(await storedEvents(page)).toEqual([existingEvent]);
  await page.reload();
  // The popup reopens on the page that was open.
  await expect(page.locator('.view[data-view="backup"]')).toBeVisible();
  expect(await storedEvents(page)).toEqual([existingEvent]);
});
