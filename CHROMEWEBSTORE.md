# Chrome Web Store Listing — Pocket Calendar

> Last Updated: 2026-11-12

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
Add events with a title, optional time, and class.
Give each class its own color. Month view marks each day with a colored dot per class.
Use Change theme at the top of any page to recolor the calendar: Ocean, Forest, Plum, Rose, Sunset, or the dark Midnight theme.
Right-click an event to move it, postpone it a week, duplicate it, change its class, or copy its details.
Undo a deletion right after you make it.
Download a backup file and restore it later or on another computer. Duplicate events are skipped.

IMPORT A SYLLABUS
1. Open Import syllabus and enter the class name.
2. Upload a text-based PDF or TXT file, or paste the schedule.
3. Click Find dates. Each match shows the original line from your syllabus.
4. Fix any dates or titles, uncheck what you don't want, and add the rest.

Dates such as "October 28", "Oct. 28 2026", "10/28/2026", and "2026-10-28" are recognized. Imported events are all-day; you can add times afterward. Scanned image-only PDFs are not supported.

PRIVATE BY DESIGN
Your calendar is stored only in your Chrome profile on this computer.
Syllabus files are read on your device and are never uploaded or saved.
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

| Asset              | Dimensions          | Status         | Filename                       |
| ------------------ | ------------------- | -------------- | ------------------------------ |
| Store Icon         | 128×128 PNG         | ✅ Ready       | `public/icons/calendar128.png` |
| Screenshot 1       | 1280×800 or 640×400 | ⬜ Not created |                                |
| Screenshot 2       | 1280×800 or 640×400 | ⬜ Not created |                                |
| Screenshot 3       | 1280×800 or 640×400 | ⬜ Not created |                                |
| Screenshot 4       | 1280×800 or 640×400 | ⬜ Not created |                                |
| Small Promo Tile   | 440×280             | ⬜ Not created |                                |
| Marquee Promo Tile | 1400×560            | ⬜ Not created | Optional                       |

The images in `.impeccable/review/` are design-review captures at other sizes. They
are a useful starting point but need re-capturing at 1280×800.

The extension and store icons now use the blue-and-white Pocket Day design. Its
editable source is `public/icons/pocket-day.svg`; PNG exports at 16, 32, 48, and
128 pixels are wired to the toolbar and extension listing. New toolbar screenshots
should show this icon.

The popup title uses the blue Bookmark SVG (`src/assets/bookmark-blue.svg`).
Refresh popup screenshots to show this header mark.

### Screenshot Notes

1. Month view open from the toolbar over a normal web page, with several colored class dots.
2. Syllabus import review: candidate dates with their source lines and checkboxes.
3. Classes view with custom colors and grouped events.
4. Week or Day view showing timed events.

## Permissions Justification

| Permission | Type        | Justification                                                                                                                                                                                         |
| ---------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`  | permissions | Saves the user's calendar events, chosen class colors, and chosen theme on their own device so they are still there the next time the toolbar calendar is opened. Nothing is synced or sent anywhere. |

There are no host permissions, content scripts, or optional permissions.

**Remote code:** No. All code, including the PDF reader, is bundled in the package.
Nothing is downloaded or executed at runtime.

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No.

Events the user types or imports are stored locally in the Chrome profile using
extension storage and are never transmitted. Syllabus files and pasted text are
processed in memory on the device and are not stored or sent. The extension makes
no network requests.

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

⬜ Not hosted yet. Publish the text below (for example as a public GitHub Gist,
GitHub Pages, or Google Sites page) and paste its URL into the dashboard.

```markdown
# Privacy Policy for Pocket Calendar

Last updated: November 12, 2026

## What data we collect

Pocket Calendar does not collect any personal data. We, the developers, never
receive any information from the extension.

## What stays on your device

The events you create or import (title, date, optional time, and class name) and
the colors you choose for your classes and your calendar theme are saved in your
Chrome profile on your own computer, so your calendar is there the next time you open it.

Syllabus files you upload and text you paste are read on your device only to
find dates. They are not saved and are not sent anywhere.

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

| Version | Date       | Changes                                                                                                                                                                                           | Status |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 2.0.0   | 2026-11-12 | First store submission. Day/Week/Month/Year views, class colors and actions, syllabus PDF/TXT import with review, backup and restore. Pocket Day extension icon. Change theme (six color themes). | Draft  |

## Review Notes

### Pre-submission checklist

- [x] Security review done 2026-11-05: storage-only permission, strict CSP, no network requests, no remote code, no source maps, validated imports, no known vulnerabilities in shipped libraries.
- [x] `npm run check` and `npm run test:e2e` pass (2026-11-10: 67 unit, 49 browser tests)
- [x] ZIP contains the contents of `dist/` only (manifest.json at the ZIP root): `../pocket-calendar-2.0.0.zip`
- [ ] At least one 1280×800 screenshot
- [ ] Privacy policy URL is live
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

### Rejection History

None yet.
