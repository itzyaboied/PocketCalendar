# Pocket Calendar

Pocket Calendar is a Chrome extension (Manifest V3) that opens a calendar from the browser toolbar, over the current page, without a separate tab or application. It also turns the dates in a class syllabus into calendar events, which the user reviews before saving. All data stays in the local Chrome profile: the extension has no account, server, analytics or AI service, and it requests only the `storage` permission.

Current version: 2.1.0. Chrome 125 or newer is required.

## Installation

A Chrome Web Store listing is in preparation. Until then, the extension is installed unpacked:

1. `npm ci` and `npm run build` (Node.js 24 or newer) produce the installable extension in `dist/`. A production ZIP extracted to a permanent folder works the same way.
2. Developer mode is enabled at `chrome://extensions`.
3. **Load unpacked** is pointed at `PocketCalendar/dist`, or at the extracted folder that contains `manifest.json`.
4. Pocket Calendar is pinned from Chrome's Extensions (puzzle-piece) menu.

An unpacked extension's ID depends on its folder path, and its saved events are tied to that ID. Updating an existing installation therefore means rebuilding and clicking **Reload** on `chrome://extensions` without removing the extension or moving the folder. The build also writes a compatibility `manifest.json` and `popup.html` to the project root, so installations made from the original **PocketCalendar** folder keep their ID and events. Moving to a new folder or computer requires a backup from the old installation and a restore in the new one.

## Features

### Calendar

Events have a title, a date, an optional time, an optional class or category, and optional details of up to 2,000 characters. Each event in the day panel can be edited or deleted, and a deletion can be undone from the status bar immediately afterward. Any number of events can share a date and time.

The calendar has Day, Week, Month and Year views:

- **Day** separates all-day events from a timed schedule.
- **Week** groups events by date, starting on Sunday.
- **Month** marks each date with one colored dot per class that has an event on it.
- **Year** shows all twelve months with event counts; selecting a month opens it.

The arrows beside the heading move by the active period, and **Today** returns to the current date without changing the view. In the month grid, the arrow keys move the selected day, Home and End jump to the start and end of its week, and Page Up and Page Down move by month (by year with Shift).

### Repeating events

An event can repeat daily, weekly, every two weeks, monthly or yearly, optionally until an end date. A repeating event is stored once and appears on every date its rule reaches, including the month dots and the month and year counts. Monthly and yearly repeats that fall on a day a month lacks (the 31st, or February 29) use that month's last day. Editing or deleting a repeating event affects the whole series; changing a single occurrence is not yet supported.

### Day panel

The selected day's events and the event form sit in a panel on the right that slides like a drawer. Dragging its edge strip, swiping on the panel, clicking the strip, or pressing the Left and Right arrow keys on the focused strip opens and closes it. A tab attached to the top of the event form slides the form down so the event list fills the panel; its arrow points up while the form is hidden. Both positions are remembered.

### Classes

The **Classes** page groups events by class name, ignoring capitalization and extra spaces; events without a class appear under **Unassigned events**. Each class has a saved color, used for its dots in the month view. A class card offers **Clear events**, which deletes the class's events but keeps the class and its color, and **Delete class**, which removes the class, its color and all of its events. Each event row has **Edit** and **Delete** buttons.

Right-clicking an event (or pressing Shift+F10 on its Edit button) opens quick actions: Change class, Move to date, Postpone 1 week, Make all-day, Duplicate, Show in calendar, Copy details, Edit and Delete. Changing an event's class keeps its title, date and time.

### Syllabus import

The import works by deterministic pattern matching on the device; no AI or OCR service is involved.

1. A class name is required, along with its color, the year to assume for dates written without one, and whether numeric dates are month/day or day/month. An existing class keeps its saved color.
2. The syllabus is supplied as a text-based PDF or TXT file (up to 20 MB and 150 pages), or pasted as text. Syllabi from Canvas LMS can be downloaded as PDFs; designs from Canva need to be exported as PDFs with selectable text.
3. **Find dates** lists each match with the source line it came from. Dates and titles can be corrected and unwanted matches unchecked.
4. **Add selected events** saves the remaining matches as all-day events. Exact duplicates (same title, date, time and class) are skipped.

Recognized formats include `October 28`, `Oct. 28 2026`, `28 October 2026`, `10/28/2026` and `2026-10-28`. Two-digit years are read as 2000–2099.

The matcher only finds explicit dates. It cannot tell a deadline from a policy example or a historical reference, and it does not expand recurring classes, relative dates, date ranges such as `Oct 1–5`, or dates implied by an earlier table row. Several dates on one line produce separate candidates that share the line's text. Tables, columns, PDF reading order and unusual typography can mix up titles, so the review step is a deliberate part of the workflow. Image-only scans need OCR outside the extension.

### Themes

**Change theme**, in the header, applies one of six built-in themes: Ocean, Forest, Plum, Rose, Sunset and the dark Midnight. **Create custom theme…** in the same menu builds a theme from a name, an accent color and a background color. The rest of the palette is derived from those two colors, and the accent is adjusted when needed so text and buttons stay readable; a dark background switches the text to light automatically. The calendar previews the colors while they are being chosen. Up to twelve custom themes are kept on the device, each editable or deletable from the pencil beside it. Custom themes are not included in backups.

### Settings

The gear at the far right of the header opens **Settings**, where the extension's school-oriented titles can be renamed: the tagline, the four page names, the Import, Backup and Classes headings, the import name and color fields, the event form's class field, and the Change class action. **Start from** fills every field with the School (original), Work or Personal wording, and nothing changes until **Save names** is pressed. A blank field falls back to its original name.

Names are limited to 20 characters for page names, 30 for fields and actions, 40 for headings and 60 for the tagline. Hidden characters such as zero-width spaces and right-to-left overrides are removed, saved names are validated again when loaded, and names are always rendered as plain text. Only titles are renamed; longer help text and messages keep the original wording.

### Unsaved work

Chrome closes the popup whenever focus leaves it. Pocket Calendar reopens on the same page and calendar view, with any half-written or half-edited event restored on its day. An unfinished syllabus import is restored as well, including the class settings, the syllabus text and the reviewed matches. A draft is discarded once it is saved or cancelled or another day is selected; an import is discarded once its events are added.

## Privacy and backup

The extension requests only the `storage` permission. It has no host access and cannot read or change the pages being viewed. It makes no network requests, loads no remote code, and bundles PDF.js locally. Events, class colors, the theme, custom themes and renamed titles are stored in the Chrome profile's extension storage. Unfinished drafts and imports are kept in the popup's local storage until they are completed or discarded. Uploaded files themselves are never stored. There is no calendar synchronization and no notification system.

**Backup** downloads a JSON file of all events and class colors. **Restore** merges a backup into the existing calendar, skips exact duplicate events, and keeps colors already chosen for existing classes. Backups from earlier versions without class colors still restore. Removing the extension or the Chrome profile deletes its stored data, so a backup should be made first.

The privacy policy is published at https://gist.github.com/itzyaboied/17e4616a2e819bcb0ad776e4c22a0397.

## Development

The extension is built with React 19, strict TypeScript, Vite and Mozilla PDF.js. Dependencies are pinned to exact versions with a lockfile. PDF code loads only when a file is read, and its worker, CMaps, fonts and license ship inside the package, along with React's licenses in `dist/licenses`. Nothing is fetched at runtime.

```sh
npm ci
npm run dev            # preview at http://127.0.0.1:5173/popup.html
npm run check          # lint, format check, unit tests, type check, build
npx playwright install chromium
npm run test:e2e       # browser tests against the production build
```

The development preview stores data in a separate `localStorage` namespace; the installed extension uses Chrome extension storage. Browser tests run against the production build with isolated test data. On Windows, additional native tests load the built extension into isolated Edge profiles and exercise the real extension APIs, including the toolbar popup's automatic sizing; they are skipped when Edge is unavailable. Setting `PLAYWRIGHT_CHANNEL` to `msedge` or `chrome` runs all browser tests in that installed browser. Toolbar anchoring and outside-click dismissal are checked manually.

```text
src/
  app/                  App shell, header, navigation, status bar
  domain/               Pure logic: dates, events, repeats, parsing, backups,
                        classes, themes, renamable titles, shared types
  features/calendar/    Month grid, Day/Week/Year views, day panel, event form
  features/classes/     Classes page, right-click menu, action dialogs
  features/import/      Syllabus input and candidate review
  features/backup/      Backup and restore
  features/theme/       Theme menu and custom theme editor
  features/settings/    Settings page for renaming titles
  hooks/                Event, theme, title and dialog state
  services/             Chrome storage, PDF and file reading, downloads
  styles/               Design tokens and feature styles
  test/                 Unit-test setup
tests/                  Browser workflows and native extension checks
public/                 Source extension manifest and icons
dist/                   Generated, installable extension
```

Domain code stays free of browser APIs, external input is validated before anything is written, and the `events` storage key, existing event IDs and version 1 backups remain compatible. Storage that fails validation blocks writes and offers a retry instead of being overwritten. [AGENTS.md](AGENTS.md) records the engineering conventions and [MIGRATION.md](MIGRATION.md) the move to React and TypeScript.

The Vite source entry is `src/popup.html`. The root `popup.html` and `manifest.json` are generated compatibility files and should not be edited or loaded directly. After a rebuild, the extension is reloaded on `chrome://extensions` and the popup reopened; errors from earlier builds can linger in Chrome's error list until cleared.

The installed popup sets explicit 760 × 590 document dimensions. Viewport-based sizing and the narrow-screen layout apply only to the web preview, because applied to a toolbar popup they can trap it at Chrome's minimum 25 × 25 size.

## Design

The interface uses a blue-and-white visual system with readable labels and keyboard-navigable controls, sized so that all six calendar rows and the event form fit the 760 × 590 popup. [DESIGN.md](DESIGN.md) describes the visual tokens and [REVIEW.md](REVIEW.md) the design validation.

## References

- Chrome action (toolbar popup) API: https://developer.chrome.com/docs/extensions/reference/api/action
- PDF.js: https://github.com/mozilla/pdf.js
