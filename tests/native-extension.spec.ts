import { Buffer } from 'node:buffer';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import type { CDPSession, Page } from '@playwright/test';
import { parseStoredEvents } from '../src/domain/events';
import type { CalendarEvent } from '../src/domain/types';

interface InstalledExtension {
  id: string;
  name: string;
  state: string;
  manifestErrors: unknown[];
}

interface ExtensionManagerApi {
  chrome?: {
    developerPrivate?: {
      getExtensionsInfo: (
        options: { includeDisabled: boolean; includeTerminated: boolean },
        callback: (extensions: InstalledExtension[]) => void,
      ) => void;
    };
  };
}

async function findNativeExtension(page: Page): Promise<string> {
  await page.goto('edge://extensions');
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const api = (globalThis as unknown as ExtensionManagerApi).chrome
          ?.developerPrivate;
        if (!api) {
          reject(
            new Error(
              'The isolated Edge extension manager API is unavailable.',
            ),
          );
          return;
        }

        api.getExtensionsInfo(
          { includeDisabled: true, includeTerminated: true },
          (extensions) => {
            const extension = extensions.find(
              (item) => item.name === 'Pocket Calendar',
            );
            if (
              !extension ||
              extension.state !== 'ENABLED' ||
              extension.manifestErrors.length > 0
            ) {
              reject(
                new Error(
                  'Pocket Calendar did not load as an enabled unpacked extension.',
                ),
              );
              return;
            }
            resolve(extension.id);
          },
        );
      }),
  );
}

function nativeSyllabusPdf(): Buffer {
  const content =
    'BT /F1 12 Tf 50 740 Td (November 3 2026 Native PDF exam) Tj ET\n';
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
  offsets.forEach((offset) => {
    document += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(document, 'ascii');
}

async function readNativeEvents(page: Page) {
  const events: unknown = await page.evaluate(async () => {
    const data = await chrome.storage.local.get('events');
    return data.events;
  });
  return parseStoredEvents(events);
}

async function expectCompiledScripts(page: Page) {
  const scripts = await page.evaluate(async () =>
    Promise.all(
      [...document.scripts]
        .filter((script) => script.src)
        .map(async (script) => {
          const response = await fetch(script.src);
          return {
            url: script.src,
            status: response.status,
            contentType: response.headers.get('content-type'),
          };
        }),
    ),
  );

  expect(
    scripts.length,
    'The popup must load compiled application scripts',
  ).toBeGreaterThan(0);
  for (const script of scripts) {
    expect(
      script.url,
      'Chrome must never receive a TypeScript entry module',
    ).toMatch(/\.m?js(?:[?#]|$)/);
    expect(script.url).not.toMatch(/\.tsx?(?:[?#]|$)/);
    expect(script.status, script.url).toBe(200);
    expect(
      script.contentType,
      `${script.url} must have a JavaScript MIME type`,
    ).toMatch(/(?:java|ecma)script/i);
  }
}

const installations = [
  {
    name: 'packaged build',
    directory: 'dist',
    popup: 'popup.html',
    legacy: false,
  },
  {
    name: 'existing root installation',
    directory: '.',
    popup: 'popup.html',
    legacy: true,
  },
];

const edgeExecutable = path.join(
  process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)',
  'Microsoft',
  'Edge',
  'Application',
  'msedge.exe',
);
const nativeEdgeAvailable =
  process.platform === 'win32' && existsSync(edgeExecutable);

interface NativeCommandResult {
  result?: { value?: unknown };
  data?: string;
  exceptionDetails?: unknown;
}

async function sendNativeCommand(
  session: CDPSession,
  sessionId: string,
  method: string,
  params: Record<string, unknown>,
): Promise<NativeCommandResult> {
  let onMessage: (event: { sessionId: string; message: string }) => void;
  let timeout: ReturnType<typeof setTimeout>;
  const response = new Promise<NativeCommandResult>((resolve, reject) => {
    timeout = setTimeout(
      () => reject(new Error('Native popup evaluation timed out.')),
      5000,
    );
    onMessage = (event) => {
      if (event.sessionId !== sessionId) return;
      const message = JSON.parse(event.message) as {
        id?: number;
        result?: NativeCommandResult;
        error?: unknown;
      };
      if (message.id !== 1) return;
      if (message.error || message.result?.exceptionDetails) {
        reject(
          new Error(
            JSON.stringify(message.error ?? message.result?.exceptionDetails),
          ),
        );
        return;
      }
      resolve(message.result ?? {});
    };
    session.on('Target.receivedMessageFromTarget', onMessage);
  });
  try {
    const [value] = await Promise.all([
      response,
      session.send('Target.sendMessageToTarget', {
        sessionId,
        message: JSON.stringify({
          id: 1,
          method,
          params,
        }),
      }),
    ]);
    return value;
  } finally {
    clearTimeout(timeout!);
    session.off('Target.receivedMessageFromTarget', onMessage!);
  }
}

async function evaluateNativeTarget(
  session: CDPSession,
  sessionId: string,
  expression: string,
) {
  const response = await sendNativeCommand(
    session,
    sessionId,
    'Runtime.evaluate',
    {
      expression,
      returnByValue: true,
      awaitPromise: true,
    },
  );
  return response.result?.value;
}

function nativePopupLayout() {
  function inViewport(element: Element | null) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.left >= 0 &&
      rect.top >= 0 &&
      rect.right <= innerWidth &&
      rect.bottom <= innerHeight
    );
  }
  const days = [...document.querySelectorAll('.calendar-days button')];
  return {
    width: innerWidth,
    height: innerHeight,
    calendarDayCount: days.length,
    calendarDaysInViewport: days.every(inViewport),
    saveInViewport: inViewport(
      document.querySelector('.event-form button[type="submit"]'),
    ),
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
  };
}

test.describe('native toolbar sizing', () => {
  // Clear device-descriptor emulation: Chrome must choose the popup viewport
  // from its content, rather than inherit a fixed Playwright test viewport.
  test.use({
    viewport: null,
    // A fixture override clears the configured descriptor; plain undefined
    // would fall back to the project's configured deviceScaleFactor.
    // eslint-disable-next-line no-empty-pattern
    deviceScaleFactor: async ({}, use) => {
      await use(undefined);
    },
    isMobile: false,
  });

  for (const installation of installations) {
    test(`${installation.name}: toolbar popup uses its native preferred size`, async ({
      browserName,
    }, testInfo) => {
      test.skip(
        !nativeEdgeAvailable || browserName !== 'chromium',
        'Native toolbar checks require installed Microsoft Edge on Windows.',
      );
      const extensionPath = path.resolve(installation.directory);
      const context = await chromium.launchPersistentContext(
        testInfo.outputPath('isolated-toolbar-profile'),
        {
          channel: 'msedge',
          headless: true,
          viewport: null,
          args: [
            '--screen-info={1600x1200}',
            '--window-size=1100,900',
            `--disable-extensions-except=${extensionPath}`,
            `--load-extension=${extensionPath}`,
          ],
        },
      );
      try {
        const page = context.pages()[0] ?? (await context.newPage());
        const extensionId = await findNativeExtension(page);
        await page.goto(
          `chrome-extension://${extensionId}/${installation.popup}`,
        );
        const browser = context.browser();
        if (!browser)
          throw new Error('Native extension browser is unavailable.');
        const session = await browser.newBrowserCDPSession();
        const { targetInfos: initialTargets } =
          await session.send('Target.getTargets');
        const initialIds = new Set(
          initialTargets.map((target) => target.targetId),
        );
        await page.evaluate(() => chrome.action.openPopup());
        let popupTargetId = '';
        await expect
          .poll(async () => {
            const { targetInfos } = await session.send('Target.getTargets');
            // Popup targets may be "page" or "other" and are not necessarily
            // exposed as Playwright Pages. Inspect the actual native target.
            const target = targetInfos.find(
              (item) =>
                !initialIds.has(item.targetId) &&
                item.url ===
                  `chrome-extension://${extensionId}/${installation.popup}`,
            );
            popupTargetId = target?.targetId ?? '';
            return popupTargetId;
          })
          .not.toBe('');
        // Keep one target session for the layout assertions and screenshot.
        const { sessionId } = await session.send('Target.attachToTarget', {
          targetId: popupTargetId,
          flatten: false,
        });
        await expect
          .poll(
            () =>
              evaluateNativeTarget(
                session,
                sessionId,
                `(${nativePopupLayout.toString()})()`,
              ),
            {
              message:
                'Toolbar popup must size itself to 760 × 590 and show all calendar controls.',
            },
          )
          .toEqual({
            width: 760,
            height: 590,
            calendarDayCount: 42,
            calendarDaysInViewport: true,
            saveInViewport: true,
            horizontalOverflow: false,
          });
        const screenshot = await sendNativeCommand(
          session,
          sessionId,
          'Page.captureScreenshot',
          {
            format: 'png',
            captureBeyondViewport: false,
          },
        );
        if (!screenshot.data)
          throw new Error('Native toolbar screenshot is missing.');
        const screenshotPath = testInfo.outputPath('native-toolbar.png');
        await writeFile(screenshotPath, Buffer.from(screenshot.data, 'base64'));
        await testInfo.attach('native-toolbar', {
          path: screenshotPath,
          contentType: 'image/png',
        });
        for (const [label, selector, count] of [
          ['Day', '.agenda-day', 1],
          ['Week', '.agenda-day', 7],
          ['Year', '.year-month', 12],
        ] as const) {
          await evaluateNativeTarget(
            session,
            sessionId,
            `[...document.querySelectorAll('.calendar-view-switch button')]
              .find(button => button.textContent === ${JSON.stringify(label)}).click()`,
          );
          await expect
            .poll(() =>
              evaluateNativeTarget(
                session,
                sessionId,
                `({
                  width: innerWidth,
                  height: innerHeight,
                  items: document.querySelectorAll(${JSON.stringify(selector)}).length,
                  activeView: document.querySelector('.calendar-view-switch [aria-pressed="true"]')?.textContent,
                  saveInViewport: (${nativePopupLayout.toString()})().saveInViewport
                })`,
              ),
            )
            .toEqual({
              width: 760,
              height: 590,
              items: count,
              activeView: label,
              saveInViewport: true,
            });
        }
      } finally {
        await context.close();
      }
    });
  }
});

for (const installation of installations) {
  test(`${installation.name}: runs native storage, CSP and local PDF workers`, async ({
    browserName,
  }, testInfo) => {
    test.skip(
      !nativeEdgeAvailable,
      'Native extension smoke checks require installed Microsoft Edge on Windows',
    );
    test.skip(
      browserName !== 'chromium',
      'Native extension verification requires Chromium.',
    );
    const extensionPath = path.resolve(installation.directory);
    const context = await chromium.launchPersistentContext(
      testInfo.outputPath('isolated-profile'),
      {
        channel: 'msedge',
        headless: true,
        viewport: { width: 760, height: 590 },
        locale: 'en-US',
        timezoneId: 'America/New_York',
        args: [
          `--disable-extensions-except=${extensionPath}`,
          `--load-extension=${extensionPath}`,
        ],
      },
    );

    try {
      const manager = await context.newPage();
      const extensionId = await findNativeExtension(manager);
      await manager.close();
      const page = await context.newPage();
      const errors: string[] = [];
      const remoteRequests: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('request', (request) => {
        if (/^https?:/.test(request.url())) remoteRequests.push(request.url());
      });
      await page.clock.setFixedTime(new Date('2026-11-02T17:00:00Z'));
      await page.goto(
        `chrome-extension://${extensionId}/${installation.popup}`,
      );
      await expect(
        page.getByRole('heading', { name: 'Pocket Calendar', exact: true }),
      ).toBeVisible();
      await expect(page.locator('.calendar-days button')).toHaveCount(42);
      await expectCompiledScripts(page);

      const manifest = await page.evaluate(() => chrome.runtime.getManifest());
      expect(manifest.manifest_version).toBe(3);
      expect(manifest).toMatchObject({
        action: { default_popup: installation.popup },
      });
      expect(manifest.permissions).toEqual(['storage']);
      expect(manifest.content_security_policy).toEqual({
        extension_pages:
          "script-src 'self'; object-src 'self'; worker-src 'self'",
      });

      const assets = await page.evaluate(async () => {
        const base = new URL('.', document.baseURI);
        const paths = [
          'vendor/pdf/cmaps/UniJIS-UTF16-H.bcmap',
          'vendor/pdf/standard_fonts/LiberationSans-Regular.ttf',
          'vendor/pdf/LICENSE',
          'licenses/react.txt',
          'licenses/react-dom.txt',
          'licenses/scheduler.txt',
        ];
        return Promise.all(
          paths.map(async (asset) => {
            const response = await fetch(new URL(asset, base));
            return {
              asset,
              status: response.status,
              size: (await response.arrayBuffer()).byteLength,
            };
          }),
        );
      });
      for (const asset of assets) {
        expect(asset.status, `${asset.asset} must be packaged locally`).toBe(
          200,
        );
        expect(asset.size, `${asset.asset} must contain data`).toBeGreaterThan(
          0,
        );
      }

      const legacyEvent: CalendarEvent = {
        id: 'legacy-profile-event-id',
        title: 'Previously saved exam',
        date: '2026-11-02',
        time: '',
        course: 'Legacy course',
      };
      const initialEvents = installation.legacy ? [legacyEvent] : [];
      await page.evaluate(
        (events) => chrome.storage.local.set({ events }),
        initialEvents,
      );
      await page.reload();
      if (installation.legacy) {
        await expect(page.locator('.event strong')).toHaveText(
          legacyEvent.title,
        );
      }
      const expectedTitles = [
        ...initialEvents.map((event) => event.title),
        'Native storage event',
      ];

      await page
        .locator('.event-form')
        .getByLabel('Title', { exact: true })
        .fill('Native storage event');
      await page
        .getByRole('button', { name: 'Save event', exact: true })
        .click();
      await expect(page.locator('.event strong')).toHaveText(expectedTitles);
      expect(await readNativeEvents(page)).toEqual([
        ...initialEvents,
        expect.objectContaining({
          title: 'Native storage event',
          date: '2026-11-02',
        }),
      ]);
      await page.reload();
      await expect(page.locator('.event strong')).toHaveText(expectedTitles);
      await page.screenshot({
        path: testInfo.outputPath('native-extension.png'),
      });

      await page
        .getByRole('button', { name: 'Import syllabus', exact: true })
        .click();
      await page
        .getByLabel('Class name', { exact: true })
        .fill('Native course');
      await page.getByLabel('Choose syllabus', { exact: true }).setInputFiles({
        name: 'native-syllabus.pdf',
        mimeType: 'application/pdf',
        buffer: nativeSyllabusPdf(),
      });
      await expect(page.getByLabel('Or paste syllabus text')).toHaveValue(
        /Native PDF exam/,
      );
      await page
        .getByRole('button', { name: 'Find dates', exact: true })
        .click();
      await expect(page.locator('.candidate')).toHaveCount(1);
      await expect(
        page.getByLabel('Date for candidate 1', { exact: true }),
      ).toHaveValue('2026-11-03');
      await page
        .getByRole('button', { name: 'Add selected events', exact: true })
        .click();
      await expect(page.locator('.view[data-view="calendar"]')).toBeVisible();
      expect(await readNativeEvents(page)).toEqual([
        ...initialEvents,
        expect.objectContaining({ title: 'Native storage event' }),
        expect.objectContaining({
          title: 'Native PDF exam',
          date: '2026-11-03',
        }),
      ]);
      if (installation.legacy) {
        const saved = await readNativeEvents(page);
        // Keep the route advertised by the previous build working as well as
        // the original popup path retained by an already-loaded manifest.
        await page.goto(`chrome-extension://${extensionId}/dist/popup.html`);
        await expect(page.locator('.calendar-days button')).toHaveCount(42);
        await expectCompiledScripts(page);
        expect(await readNativeEvents(page)).toEqual(saved);
      }
      expect(errors).toEqual([]);
      expect(remoteRequests).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
