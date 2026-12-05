# Chrome Web Store Listing — Pocket Calendar

> Last Updated: 2026-11-23

Copy each field below into the Chrome Developer Dashboard. Upload a ZIP of the
`dist` folder only (after `npm run check`), never the project folder.

## Store Listing

**Extension Name**

Pocket Calendar

**Short Description** (132 characters max)

```text
A calendar in your toolbar. Add events, color-code classes, and pull dates from a syllabus PDF on your own device, with no account.
```

**Detailed Description**

Paste as plain text (the store does not render Markdown):

```text
Pocket Calendar puts a full calendar one click away in your Chrome toolbar, and turns the dates in a class syllabus into calendar events you review before saving.

WHAT YOU CAN DO
Open your calendar over any page without switching tabs or apps.
Switch between Day, Week, Month, and Year views.
Add events with a title, optional time, class, and details such as the room or what to bring.
Make an event repeat every day, week, two weeks, month, or year, with an optional end date. Overlapping events are fine.
Give each class its own color. Month view marks each day with a colored dot per class.
Use Change theme at the top of any page to recolor the calendar: Ocean, Forest, Plum, Rose, Sunset, or the dark Midnight theme.
Not a student? Open Settings (the gear at the top right) to rename pages and labels, or pick the Work or Personal wording in one click.
Or create your own theme: pick an accent and a background color, and the text and borders are matched automatically so it stays readable.
Right-click an event to move it, postpone it a week, duplicate it, change its class, or copy its details.
Undo a deletion right after you make it.
Pick up where you left off: clicking away closes the calendar, but it reopens on the same page with your half-written event or unfinished syllabus import still there.
Download a backup file and restore it later or on another computer. Duplicate events are skipped.

IMPORT A SYLLABUS
1. Open Import syllabus and enter the class name.
2. Upload a text-based PDF or TXT file, or paste the schedule.
3. Click Find dates. Each match shows the original line from your syllabus.
4. Fix any dates or titles, uncheck what you don't want, and add the rest.

Dates such as "October 28", "Oct. 28 2026", "10/28/2026", and "2026-10-28" are recognized. Imported events are all-day; you can add times afterward. Scanned image-only PDFs are not supported.

PRIVATE BY DESIGN
Your calendar is stored only in your Chrome profile on this computer.
Syllabus files are read on your device and are never uploaded. An unfinished import is kept on your device only until you add its events.
No account, no AI service, no analytics, and no servers.
The extension cannot read or change the websites you visit.

Tip: download a backup before removing the extension or changing computers, since removing the extension also removes its saved events.
```

**Category**

Productivity

**Single Purpose**

A toolbar calendar for keeping track of events, including dates imported from a class syllabus.

**Primary Language**

English

## Graphics & Assets

| Asset              | Dimensions          | Status         | Filename                                                |
| ------------------ | ------------------- | -------------- | ------------------------------------------------------- |
| Store Icon         | 128×128 PNG         | ✅ Ready       | `public/icons/calendar128.png`                          |
| Screenshot 1       | 1280×800 or 640×400 | ⬜ Not created |                                                         |
| Screenshot 2       | 1280×800 or 640×400 | ⬜ Not created |                                                         |
| Screenshot 3       | 1280×800 or 640×400 | ⬜ Not created |                                                         |
| Screenshot 4       | 1280×800 or 640×400 | ⬜ Not created |                                                         |
| Small Promo Tile   | 440×280             | ✅ Ready       | `../artifacts/pocket-calendar-promo-import-440x280.png` |
| Marquee Promo Tile | 1400×560            | ⬜ Not created | Optional                                                |

The images in `.impeccable/review/` are design-review captures at other sizes. They
are a useful starting point but need re-capturing at 1280×800.

The extension and store icons now use the blue-and-white Pocket Day design. Its
editable source is `public/icons/pocket-day.svg`; PNG exports at 16, 32, 48, and
128 pixels are wired to the toolbar and extension listing. New toolbar screenshots
should show this icon.

Pocket Day artwork is centered inside a 96×96 safe area on its transparent
128×128 canvas. Its proportions are preserved, with at least 16 pixels of padding
on every side. Both the SVG master and PNG exports use this sizing.

The popup title uses the blue Bookmark SVG (`src/assets/bookmark-blue.svg`).
Refresh popup screenshots to show this header mark.

### Screenshot Notes

1. Month view open from the toolbar over a normal web page, with several colored class dots.
2. Syllabus import review: candidate dates with their source lines and checkboxes.
3. Classes view with custom colors and grouped events.
4. Week or Day view showing timed events.

## Permissions Justification

| Permission | Type        | Justification                 |
| ---------- | ----------- | ----------------------------- |
| `storage`  | permissions | See the dashboard text below. |

Paste into the dashboard's `storage` justification field:

```text
Pocket Calendar is a toolbar calendar. The popup's page is closed and cleared every time the user clicks away, so the extension needs chrome.storage.local to keep the user's calendar between openings. It stores only what the user creates in the extension: their events (title, date, optional time, class, details and repeat setting), the colors they choose for their classes, their chosen color theme, any custom themes they create (a name and two colors each), and any page or label names they rename in Settings. Unfinished work (a half-written event or a syllabus import still being reviewed) and the page that was open are kept in the extension page's own local storage, which needs no permission, so the popup can reopen where the user left off. Without this permission every event would be lost as soon as the popup closed. The data stays in the user's Chrome profile on their own device. The extension does not use sync storage and makes no network requests, so nothing is sent anywhere.
```

There are no host permissions, content scripts, or optional permissions.

**Remote code:** No. All code, including the PDF reader, is bundled in the package.
Nothing is downloaded or executed at runtime.

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No.

Events the user types or imports are stored locally in the Chrome profile using
extension storage and are never transmitted. Syllabus files and pasted text are
processed on the device and are never sent anywhere. So that clicking away from
the popup does not lose work, unfinished work is also kept locally: a half-written
event, and an import still being reviewed (its class name, settings, extracted
syllabus text, and matched dates). The event draft is removed when the event is
saved or abandoned; the import is removed once its events are added. The uploaded
file itself is never stored. The extension makes no network requests.

| Data Type                    | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
| ---------------------------- | ---------- | ----------------------- | ------- | -------------------------- |
| Personally identifiable info | No         | No                      | —       | No                         |
| Health info                  | No         | No                      | —       | No                         |
| Financial info               | No         | No                      | —       | No                         |
| Authentication info          | No         | No                      | —       | No                         |
| Personal communications      | No         | No                      | —       | No                         |
| Location                     | No         | No                      | —       | No                         |
| Web history                  | No         | No                      | —       | No                         |
| User activity                | No         | No                      | —       | No                         |
| Website content              | No         | No                      | —       | No                         |

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL**

✅ Hosted as a public GitHub Gist (updated 2026-11-23):
https://gist.github.com/itzyaboied/17e4616a2e819bcb0ad776e4c22a0397

When the text below changes, update the gist to match before submitting.

```markdown
# Privacy Policy for Pocket Calendar

Last updated: November 23, 2026

## What data we collect

Pocket Calendar does not collect any personal data. We, the developers, never
receive any information from the extension.

## What stays on your device

The events you create or import (title, date, optional time, class name, details,
and repeat setting), the colors you choose for your classes, your calendar theme,
any custom themes you create, and any page or label names you rename in Settings
are saved in your Chrome profile on your own computer, so your calendar is there
the next time you open it.

Syllabus files you upload and text you paste are read on your device only to
find dates. They are never sent anywhere.

So that closing the calendar does not lose your work, unfinished work is also kept
in your Chrome profile on your own computer: an event you have started typing, a
syllabus import you are still reviewing (the class name, the text of the syllabus,
and the dates found in it), and which page you had open. A started event is removed
when you save it or move on, and an unfinished import is removed as soon as you add
its events.

## Third-party services

Pocket Calendar does not use any third-party services, analytics, advertising,
accounts, or AI services. It makes no network requests.

## Data sharing

Your data is never sold, shared, or transferred to anyone.

## Access and deletion

You can edit or delete any event inside the extension at any time. Use Backup to
download a copy of your events. Removing the extension from Chrome permanently
deletes all of its stored data.

## Website access

Pocket Calendar cannot read or change the websites you visit.

## Changes to this policy

If this policy changes, the updated version will be posted at this address with a
new "Last updated" date.

## Contact

Questions about this policy: hondaroja2015@gmail.com
```

## Distribution

**Trader status**: Non-trader (free, no ads, no donations). Revisit if donations or paid features are added.

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name**: ⬜ To fill in

**Contact Email**: hondaroja2015@gmail.com (shown publicly on the listing)

**Support URL / Email**: hondaroja2015@gmail.com

**Homepage URL**: Optional

## Version History

| Version | Date       | Changes                                                                                                                                                                                                                                                                                                                                                                                                         | Status          |
| ------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 2.1.0   | 2026-11-23 | First store submission. Day/Week/Month/Year views, class colors and actions, syllabus PDF/TXT import with review, backup and restore. Pocket Day extension icon. Change theme (six color themes, plus user-made custom themes). Event details and repeating events. Settings to rename pages and labels (School, Work, Personal presets). Reopens on the last page with unsaved event and import work restored. | Ready to upload |
| 2.0.0   | 2026-11-12 | Internal build, never submitted. Superseded by 2.1.0.                                                                                                                                                                                                                                                                                                                                                           | Not submitted   |

## Review Notes

### Pre-submission checklist

- [x] Security review done 2026-11-05: storage-only permission, strict CSP, no network requests, no remote code, no source maps, validated imports, no known vulnerabilities in shipped libraries.
- [x] `npm run check` and `npm run test:e2e` pass on the 2.1.0 build (2026-11-23: 104 unit, 63 browser tests, including the built extension loaded in Chrome)
- [x] ZIP contains the contents of `dist/` only (manifest.json at the ZIP root, byte-identical to the tested build): `../pocket-calendar-2.1.0.zip` (2026-11-23, 2.2 MB, 200 files)
- [x] Manifest version 2.1.0; only the `storage` permission; icons 16/32/48/128 at their declared sizes; no source maps or remote code; `npm audit --omit=dev` reports 0 vulnerabilities (2026-11-23)
- [ ] At least one 1280×800 screenshot
- [x] Privacy policy URL is live (GitHub Gist, matches this file as of 2026-11-23)
- [x] Contact email filled in
- [ ] Publisher name filled in

### Known Issues / Limitations

- The store build gets a new extension ID, so it does not share data with an existing
  unpacked install. Users moving over should export a backup from the unpacked version
  and restore it in the store version.
- Image-only (scanned) PDFs are not supported; only PDFs with selectable text.
- Date matching is pattern-based. It skips date ranges, recurring classes, and relative
  dates, which is why every import is reviewed before saving.
- No sync between computers and no reminders/notifications in this version.
- A repeating event is one event: editing or deleting it changes every occurrence.
  Skipping or changing a single occurrence is not supported yet.

### Rejection History

None yet.
