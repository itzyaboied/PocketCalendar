import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { CalendarEvent, ClassDefinition } from '../src/domain/types';
import { installStorageMock } from './helpers';

const colors = [
  '#284cc2',
  '#ffffff',
  '#000000',
  '#a83c72',
  '#147a67',
  '#ad5d12',
  '#7250aa',
  '#b63f41',
  '#39762c',
  '#337895',
  '#d43f81',
  '#c3750b',
] as const;
const classes: ClassDefinition[] = Array.from({ length: 24 }, (_, index) => ({
  name: `Class ${String(index + 1).padStart(2, '0')}`,
  color: colors[index % colors.length] ?? colors[0],
}));
classes.push({ name: 'Unassigned', color: '#db285b' });

function classEvents(date: string, count: number): CalendarEvent[] {
  return classes.slice(0, count).map((course, index) => ({
    id: `${date}-class-${index}`,
    title: `${course.name} assignment`,
    date,
    time: '',
    course: course.name,
  }));
}

const events: CalendarEvent[] = [
  ...classEvents('2026-11-02', 12),
  ...classEvents('2026-11-03', 1),
  ...classEvents('2026-11-04', 3),
  ...classEvents('2026-11-05', 6),
  ...classEvents('2026-11-08', 24),
  {
    id: 'repeat-class',
    title: 'Another assignment in the same class',
    date: '2026-11-03',
    time: '13:00',
    course: ' CLASS   01 ',
  },
  {
    id: 'repeat-dense-class',
    title: 'Repeated class on the halo date',
    date: '2026-11-02',
    time: '09:00',
    course: 'class 01',
  },
  {
    id: 'legacy-unassigned',
    title: 'Legacy event with no class',
    date: '2026-11-06',
    time: '',
    course: '',
  },
  {
    id: 'real-unassigned-class',
    title: 'An actual class named Unassigned',
    date: '2026-11-06',
    time: '',
    course: 'Unassigned',
  },
];

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
});

async function openColoredCalendar(page: Page) {
  await installStorageMock(page, { events, classes });
  await page.goto('/popup.html');
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
  await expect(
    page.getByRole('button', { name: 'Save event', exact: true }),
  ).toBeEnabled();
}

async function expectMarkersInsideDateCells(page: Page) {
  const overflowing = await page
    .locator('.calendar-days button')
    .evaluateAll((buttons) =>
      buttons.flatMap((button) => {
        const cell = button.getBoundingClientRect();
        return [...button.querySelectorAll('.class-marker path')].flatMap(
          (path) => {
            const bounds = path.getBoundingClientRect();
            // non-scaling-stroke stays in CSS pixels even though the SVG
            // perimeter stretches with its date cell.
            const radius =
              Number.parseFloat(getComputedStyle(path).strokeWidth) / 2;
            const within =
              bounds.left - radius >= cell.left &&
              bounds.right + radius <= cell.right &&
              bounds.top - radius >= cell.top &&
              bounds.bottom + radius <= cell.bottom;
            return within ? [] : [button.getAttribute('data-date')];
          },
        );
      }),
    );
  expect(
    overflowing,
    'Class marks and their outlines stay inside each date',
  ).toEqual([]);
}

test('shows one colored mark per class, spreading sparse marks into dense inner halos', async ({
  page,
}, testInfo) => {
  await openColoredCalendar(page);
  const selected = page.locator('.calendar-days [data-date="2026-11-02"]');
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(selected).toHaveText('2');
  await expect(selected).toHaveAttribute('aria-description', /12 classes:/);
  await expect(selected).toHaveAttribute('aria-description', /Class 01/);
  await expect(selected.locator('.month-class-markers')).toHaveAttribute(
    'data-marker-mode',
    'halo',
  );

  for (const [date, count] of [
    ['2026-11-02', 12],
    ['2026-11-03', 1],
    ['2026-11-04', 3],
    ['2026-11-05', 6],
    ['2026-11-06', 2],
    ['2026-11-08', 24],
  ] as const) {
    await expect(
      page.locator(`.calendar-days [data-date="${date}"] .class-marker`),
    ).toHaveCount(count);
  }
  await expect(
    page.locator(
      '.calendar-days [data-date="2026-11-03"] .month-class-markers',
    ),
  ).toHaveAttribute('data-marker-mode', 'dots');
  await expect(
    page.locator(
      '.calendar-days [data-date="2026-11-07"] .month-class-markers',
    ),
  ).toHaveCount(0);
  const blue = selected.locator('.class-marker[data-class-key="class 01"]');
  const white = selected.locator('.class-marker[data-class-key="class 02"]');
  await expect(blue.locator('path').last()).toHaveAttribute(
    'stroke',
    '#284cc2',
  );
  await expect(white.locator('path').last()).toHaveAttribute(
    'stroke',
    '#ffffff',
  );
  expect(
    await blue
      .locator('.class-marker-outline')
      .evaluate((path) => getComputedStyle(path).stroke),
    'Selected dates outline colored marks so matching blue remains visible',
  ).toBe('rgb(255, 255, 255)');
  const unassigned = page.locator('.calendar-days [data-date="2026-11-06"]');
  await expect(
    unassigned.locator('.class-marker[data-class-key=""]'),
  ).toHaveCount(1);
  await expect(
    unassigned.locator('.class-marker[data-class-key="unassigned"]'),
  ).toHaveCount(1);
  await expect(page.locator('.calendar-days button[tabindex="0"]')).toHaveCount(
    1,
  );
  await expectMarkersInsideDateCells(page);
  await page.screenshot({ path: testInfo.outputPath('class-halo-month.png') });
});

test('keeps the class marks exclusive to Month view', async ({ page }) => {
  await openColoredCalendar(page);
  const views = page.getByRole('group', { name: 'Calendar view', exact: true });
  for (const name of ['Day', 'Week', 'Year']) {
    await views.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('.month-class-markers')).toHaveCount(0);
  }
  await views.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(page.locator('.calendar-days button')).toHaveCount(42);
  await expect(
    page.locator('.calendar-days [data-date="2026-11-02"] .class-marker'),
  ).toHaveCount(12);
});

test('fits colored dots and halos inside narrow date cells', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openColoredCalendar(page);
  await expectMarkersInsideDateCells(page);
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
  await page.screenshot({ path: testInfo.outputPath('class-halo-narrow.png') });
});
