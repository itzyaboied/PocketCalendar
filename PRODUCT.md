# Pocket Calendar

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students who want quick access to their plans and a way to turn syllabus dates into calendar events while browsing.

## Product Purpose

Make semester planning accessible from Chrome's toolbar without opening another tab or application. Students can review syllabus dates, save the events they choose, and consult or adjust their plans from the popup.

## Positioning

A locally installed Chrome calendar extension with private, deterministic syllabus date extraction. Import review is an explicit part of the workflow; extraction does not claim to understand a syllabus.

## Operating Context

- Open the pinned toolbar icon to use the calendar popup over the current page.
- Browse months, select a day, and create or manage events with a title, optional time, and class/category.
- Import a text-based syllabus PDF or TXT file, or paste schedule text. Choose the class, fallback year, and numeric date order; review source lines, correct candidates, and select events before saving.
- Download JSON backups and restore them by merging events and skipping duplicates.
- The popup closes on outside clicks. Saved events persist; unsaved form edits and import previews are temporary.

## Capabilities and Constraints

The following constraints are confirmed requirements for future work:

- Keep the Chrome toolbar popup as the product surface.
- Store events locally in the Chrome profile.
- Require no account, AI service, or server uploads.
- Preserve user review before importing syllabus dates.

Current implementation facts:

- Chrome Manifest V3; React and strict TypeScript bundled with Vite. Source entry: `src/main.tsx` via the minimal `src/popup.html` shell. `dist/` is the installable production build. Generated root `popup.html` and `manifest.json` preserve the original unpacked installation path and extension ID while loading compiled assets.
- Only the storage permission is requested. No host access, page reading/modification, analytics, remote code, backend, or API keys.
- PDF.js is bundled locally. Uploaded syllabuses and pasted text are not persisted; selected events are.
- Event management includes edit, delete, and immediate undo. Imports and restores skip duplicate title/date/time/class combinations.
- Imports create all-day events; users may add times afterward.
- PDF input is limited to 20 MB and 150 pages. Image-only scans need external OCR.
- Extraction requires explicit dates. Recurrences, relative dates, date ranges, implied table dates, and cross-year inference are not supported reliably. PDF layout can mix titles; retain access to source context for review.
- No calendar synchronization or notifications exist in this version.
- Chrome controls the popup's outer placement and lifetime.
- Removing the extension or Chrome profile can remove events; backup is the portability mechanism.

## Brand Commitments

The existing product name is Pocket Calendar. Calendar icon assets are in `icons/`. No additional binding voice or visual requirements were established during init.

## Evidence on Hand

- `README.md`: installation, workflows, privacy, parsing limitations, and previously reported validation.
- `public/manifest.json`: canonical permissions, entry point, and content security policy.
- `src/app`, `src/features`, `src/domain`, `src/services`, and `src/styles`: React interface, typed logic, browser adapters, and visual system.
- `package.json`, `package-lock.json`, and `vite.config.ts`: pinned dependencies and local PDF.js/worker/font/license packaging.
- `MIGRATION.md` and `tests/`: migration report and parity checks.

## Product Principles

- Keep plans quickly accessible while students browse.
- Keep personal schedules and syllabus processing on the user's device.
- Make extraction limitations visible and keep students in control of imported events.
- Preserve saved plans and support explicit backup and restore.

## Open Decisions

No product-specific accessibility standard or additional audience requirements have been confirmed. Synchronization and notifications are absent today; their permanent exclusion was not established.
