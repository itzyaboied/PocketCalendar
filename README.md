# Pocket Calendar

A Chrome Manifest V3 extension. Click its pinned toolbar icon to open a calendar over the current page, without opening another tab or application.

## Install

For an existing installation, run `npm run build` and click **Reload** on `chrome://extensions`. Keep the original **PocketCalendar** folder selected: the build generates a compatibility manifest there so the extension ID and existing events stay intact. Do not remove the extension to update it.

For a new installation:

1. Run `npm ci` and `npm run build` with Node.js 24 or newer, or extract the supplied production ZIP into a permanent folder.
2. In Chrome, enter chrome://extensions in the address bar.
3. Enable Developer mode in the upper-right corner.
4. Click **Load unpacked** and choose **PocketCalendar/dist**, or the extracted production ZIP folder containing manifest.json.
5. Open Chrome's puzzle-piece Extensions menu and pin Pocket Calendar.
6. Click the calendar icon.

This is a locally installable extension, not a Chrome Web Store listing. Chrome 125 or newer is required. Keep the installed folder in the same location; unpacked extension IDs depend on their folder path. If moving to a new folder or computer, export a backup first and restore it in the new installation.

## Calendar

Browse months, click any day, and add a title, optional time, and class/category. Use Edit or Delete next to an event. Undo is available immediately after deletion. Events save in this Chrome profile's local extension storage.

Every event can have optional **details** (up to 2,000 characters), shown under the event in the day panel, the Day and Week views, and the Classes tab. An event can also **repeat**: every day, week, 2 weeks, month, or year, optionally until an end date. A repeating event is saved once and appears on every date it reaches, with a dot on each of those days and a place in the month and year counts. Monthly and yearly repeats on a day a month lacks (the 31st, or February 29) use that month's last day. Editing or deleting a repeating event changes the whole series; one occurrence cannot be changed on its own yet. Events may overlap freely: any number can share a date and time.

**Change theme**, at the top of every page, recolors the calendar with one of six built-in themes. Choose **Create custom theme…** in the same menu to make your own: give it a name and pick an accent color and a background color. The rest of the palette (text, borders, panels) is worked out from those two colors, and the accent is shifted slightly if needed so text and buttons stay readable; a dark background switches to light text automatically. The calendar previews your colors while you choose. Your themes appear under **Your themes** in the menu; the pencil beside one reopens it to edit or delete. Up to 12 custom themes are kept on this device. They are not part of the JSON backup.

**Settings** (the gear at the far right of the header) renames the extension's titles so it fits more than school: the tagline, the four page names, the Import, Backup and Classes headings, the import name and color fields, the event form's class field, and the Change class action. **Start from** fills every field with the School (original), Work, or Personal wording; nothing changes until you choose **Save names**. A blank field uses its original name, and the arrow beside a field restores it. Names are limited to 20 characters for page names, 30 for fields and actions, 40 for headings, and 60 for the tagline. Hidden characters such as zero-width spaces and right-to-left overrides are removed, and names are always shown as plain text. The gear closes Settings back to the page you were on. Only titles are renamed: longer help text and messages keep the original wording.

Chrome closes the popup whenever you click away. Pocket Calendar reopens on the page you were on (and the same Day/Week/Month/Year view), with a half-written or half-edited event still in the form on its day. An unfinished syllabus import also comes back: class name, color, year, date order, the syllabus text, and the matches you were reviewing with your edits. A draft is forgotten once you save it, cancel it, or pick another day; an import is forgotten once its events are added. This unfinished work is kept only on this device.

The day panel on the right slides like a drawer: drag its left edge (or swipe on the panel) to the right to close it, and drag the edge strip left to open it again. Clicking the edge strip, or pressing the Left/Right arrow keys while it is focused, also works. Inside the panel, the tab on top of the create form slides the form down so the day's events fill the panel; its arrow flips up, so click it again to bring the form back. Unsaved form text is kept, and both choices are remembered on this device.

Use **Day**, **Week**, **Month**, and **Year** beside the calendar heading to change views. Day separates all-day events from a chronological schedule; Week groups events under their dates, starting on Sunday. Both show times and class/category labels, with Edit opening the selected event in the day editor. Year shows all 12 months with event counts; click a month to open its calendar. The arrows move by the active day, week, month, or year. Switching views preserves an unsaved editor draft; selecting a date or event replaces it. Today returns to the current date while keeping the active view.

**Classes**, beside Backup, groups events by their class name and lets you save a custom color for each class. Matching names ignore capitalization and extra spaces. Existing events without a class remain in Unassigned events. Month view shows one colored dot per distinct class on a date; additional events in the same class do not add dots. Dots spread around the inside of the date cell, forming a colored halo at twelve classes. Day, Week, and Year do not show these markers. Class names are also included in date descriptions for screen readers.

Each class card has **Clear events** (deletes every event in the class but keeps the class and its color) and **Delete class** (deletes the class, its color, and all its events). Each event row has **Edit** and **Delete**. Right-click an event (or press Shift+F10 on its Edit button) for quick actions: Change class, Move to date, Postpone 1 week, Make all-day, Duplicate, Show in calendar, Copy details, Edit, and Delete. Changing an event's class keeps its title, date, and time. Deletions can be undone from the status bar right afterward.

The Chrome toolbar popup is anchored to the icon and closes on outside clicks; saved events persist. Unsaved form edits and import previews survive tab switches inside the popup, but end when the popup closes. Arrow keys move the selected day; Home/End move to the beginning/end of its week; Page Up/Down move by month (Shift moves by year). Chrome controls the popup's outer window and placement. The extension does not read or modify the page you're viewing.

## Import a syllabus without AI

If you meant **Canvas LMS**, download the syllabus PDF from your class. If you meant **Canva**, export the design as a PDF with selectable text. No direct account connection is needed.

1. Open Import syllabus.
2. Enter a required class name, choose its color, and enter the year to use for dates without an explicit year. An existing class reuses its saved color.
3. Choose month/day or day/month for numeric dates.
4. Upload a PDF or TXT file, or paste the syllabus/schedule.
5. Click Find dates. Scroll to see all results.
6. Read the original source line, correct dates/titles, and uncheck unwanted matches.
7. Click Add selected events. Exact title/date/time/class duplicates are skipped.

Examples: October 28, Oct. 28 2026, 28 October 2026, 10/28/2026, 2026-10-28. Two-digit numeric years mean 2000–2099. Imported events are all-day events; add times afterward with Edit.

This is deterministic pattern matching, not language understanding. It ignores paragraphs without explicit dates but cannot reliably decide whether a date is a deadline, a policy example, or a historical reference. Review is deliberate. It does not expand recurring classes, relative dates, date ranges such as Oct 1–5, or dates implied from a previous table row. Multiple dates on one line produce separate candidates with shared text. Tables, columns, PDF reading order, and unusual typography can mix event titles; review the source PDF too. For cross-year semesters, adjust dates without explicit years manually.

Text-only PDFs are supported, up to 20 MB and 150 pages. Image-only scans require OCR outside this version. No AI or OCR services are called.

## Privacy and backup

Only the storage permission is requested. No host access, analytics, remote code, server, account, or API keys. PDF.js is bundled locally. The uploaded syllabus and pasted text are not saved; only the events you choose are stored. There is no Google Calendar synchronization or notification system in this version.

Backup downloads a JSON file containing events and customized class colors. Restore merges it, skips exact duplicate events, and keeps colors already chosen for existing classes. Older version 1 backups without class colors still work. Removing the extension or deleting the Chrome profile can remove stored events, so back up first.

## Implementation and checks

React 19.3.1, strict TypeScript 6.0.3, Vite 8.3.5, and Mozilla PDF.js 6.5.438. Dependencies have exact versions and an included lockfile. TypeScript 6.0 is the newest release supported by the current TypeScript ESLint toolchain. PDF code loads only when reading a file. Its worker, CMaps, fonts, and license are packaged locally, with React runtime licenses in `dist/licenses`. No dependencies are fetched at runtime.

```sh
npm ci
npm run dev
# Open http://127.0.0.1:5173/popup.html
npm run check
npx playwright install chromium
npm run test:e2e
```

Development uses a separate localStorage namespace; production uses Chrome extension storage. `npm run check` runs typed linting, formatting, unit/hook tests, strict type checking, and the production build. `npm run test:watch` supports development; `npm run format` formats source. Browser tests exercise the production build with isolated test data. On Windows, optional native tests use isolated Edge profiles and actual extension APIs, including opening the toolbar popup to verify its automatic sizing. To use installed Edge for all browser tests in PowerShell, set `$env:PLAYWRIGHT_CHANNEL='msedge'` before running `npm run test:e2e`. Native tests skip when Edge on Windows is unavailable. Toolbar anchoring and outside-click dismissal remain manual checks.

```text
src/
  app/                  Composition, navigation, status, error boundary
  domain/               Pure date/parser/event/backup logic and shared types
  features/calendar/    Grid, day editor, event form, and event list
  features/import/      Syllabus input and candidate review
  features/backup/      Export and restore interface
  hooks/                Persistent event-state orchestration
  services/             Chrome storage, PDF/file, and download adapters
  styles/               Shared tokens and feature styles
  test/                 Unit-test setup
tests/                  Browser workflows and native extension checks
public/                 Canonical extension manifest and icons
dist/                   Generated, self-contained installable extension
```

Keep browser APIs out of `domain`, validate external input before writes, and keep mutations out of React render. Existing event IDs, the `events` storage key, and version 1 backups remain compatible. Invalid storage blocks writes and offers retry. See [MIGRATION.md](MIGRATION.md) for the engineering report, validation, and tooling limits. TypeScript/React preferences are recorded in [AGENTS.md](AGENTS.md).

The HTML source is `src/popup.html`, which Vite serves at `/popup.html` during development. The project-root `popup.html` and `manifest.json` are generated compatibility files, so an existing extension's popup URL always loads compiled JavaScript. Do not load `src/popup.html` directly as an extension page. After rebuilding, click **Reload** on `chrome://extensions`, close any old popup, and reopen the toolbar icon. Previously recorded errors may remain in Chrome's error list until cleared; check whether they recur after reloading.

The installed popup uses explicit 760 × 590 document dimensions. Viewport-based constraints and narrow-screen rules apply only to the web preview: applying them to a content-sized toolbar popup can trap it at Chrome's minimum 25 × 25 size, showing a tiny box with scrollbars even though the application rendered successfully.

Chrome popup API reference: https://developer.chrome.com/docs/extensions/reference/api/action
PDF.js: https://github.com/mozilla/pdf.js

## Design refresh (November 2, 2026)

The refreshed popup uses a blue-and-white visual system, readable labels, a full-height selected-day editor and arrow-key calendar navigation. All six calendar rows and Save event fit the 760 × 590 toolbar surface. See DESIGN.md for visual tokens and REVIEW.md for validation and limitations.
