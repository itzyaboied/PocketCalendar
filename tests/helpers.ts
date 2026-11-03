import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { parseStoredEvents } from '../src/domain/events';
import type { CalendarEvent } from '../src/domain/types';

export const STORAGE_KEY = 'pocket-calendar:e2e';

interface StorageMockOptions {
  failWrites?: boolean;
}

/** The mock lives only in the browser test context, never the extension bundle. */
export async function installStorageMock(
  page: Page,
  initialData: unknown = { events: [] },
  options: StorageMockOptions = {},
) {
  await page.addInitScript(
    ({ key, data, failWrites }) => {
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(key, JSON.stringify(data));
      }

      Object.defineProperty(globalThis, 'chrome', {
        configurable: true,
        value: {
          storage: {
            local: {
              get: () => {
                const result: unknown = JSON.parse(
                  localStorage.getItem(key) ?? '{}',
                );
                return Promise.resolve(result);
              },
              set: (value: Record<string, unknown>) => {
                if (failWrites) {
                  return Promise.reject(
                    new Error('Storage write failed for this test.'),
                  );
                }
                const previous: unknown = JSON.parse(
                  localStorage.getItem(key) ?? '{}',
                );
                const state =
                  typeof previous === 'object' && previous !== null
                    ? previous
                    : {};
                localStorage.setItem(
                  key,
                  JSON.stringify({ ...state, ...value }),
                );
                return Promise.resolve();
              },
            },
          },
        },
      });
    },
    {
      key: STORAGE_KEY,
      data: initialData,
      failWrites: options.failWrites ?? false,
    },
  );
}

export async function openCalendar(
  page: Page,
  events: CalendarEvent[] = [],
  options: StorageMockOptions = {},
) {
  await installStorageMock(page, { events }, options);
  await page.goto('/popup.html');
  await expect(
    page.getByRole('heading', { name: 'Pocket Calendar', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save event', exact: true }),
  ).toBeEnabled();
}

export async function readStoredEvents(page: Page): Promise<CalendarEvent[]> {
  const stored: unknown = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? '{}') as unknown,
    STORAGE_KEY,
  );

  if (typeof stored !== 'object' || stored === null || !('events' in stored)) {
    throw new Error('The browser test storage has no events array.');
  }

  return parseStoredEvents(stored.events);
}
