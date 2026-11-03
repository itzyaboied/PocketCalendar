# React and TypeScript migration — November 2, 2026

Rewrote the application in React and strict TypeScript, preserving the Chrome toolbar popup, local-only processing, calendar workflows, reviewed syllabus imports, and version 1 backups.

## Plan followed

1. Inventory behavior, storage format, extension constraints, and visual layout before code.
2. Establish a supported React/TypeScript/Vite toolchain and self-contained build.
3. Separate domain logic, browser services, persistence orchestration, and feature components.
4. Preserve behavior while improving validation, keyboard access, recovery, and import selection.
5. Verify logic, browser workflows, native extension behavior, and rendered layout; document maintenance.

## Professionalism criteria

| Criterion           | Implementation                                                                                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File organization   | Feature folders for calendar, import, and backup; separate `domain`, `services`, `hooks`, `app`, and `styles` responsibilities.                                                                                   |
| Code organization   | Pure date/parser/validation functions have no React or Chrome dependency. Typed adapters own persistence, extraction, and downloads.                                                                              |
| Reuse               | Shared models, date utilities, validation, event identity, and merge logic serve manual entry, imports, restoration, and tests. Grid, day editor, event form/list, navigation, and status are focused components. |
| Type safety         | Strict checks, checked indexed access, exact optional properties, unused-code checks, type-only imports, and typed lint rules. External values are validated from `unknown`.                                      |
| Reliability         | Controlled forms, stable keys, retained hidden views, loading/error states, error boundary, atomic import/restore validation, serialized writes, and UI updates after persistence.                                |
| Compatibility       | Existing `events` key/schema and IDs retained. A generated root manifest preserves the original unpacked folder and extension ID. Version 1 backups remain portable.                                              |
| Accessibility       | Visible labels, accessible date/candidate names, one calendar tab stop, expanded keyboard navigation, visible focus, live status, and reduced-motion support.                                                     |
| Maintenance         | Exact package versions, npm lockfile, Node guidance, TypeScript configuration, format/lint/build/test scripts, documentation, and persistent React/TypeScript instructions in `AGENTS.md`.                        |
| Performance/privacy | Lazy PDF code; local worker/assets/licenses; storage-only permission. No account, analytics, remote code, server, or syllabus upload.                                                                             |

## Improvements

- Prevent overlapping saves; retain drafts when persistence fails.
- Block writes after invalid/failed initial loads and allow retry without clearing data.
- Reject duplicate stored IDs before edit/delete can remove multiple events.
- Guard file-read races, retain import review across navigation, and add select-all/clear-selection with counts.
- Preserve the selected calendar day after importing while resetting the unsaved editor.
- Add Home/End and month/year keyboard navigation with supported-year boundaries.
- Consolidate visual tokens and remove conflicting legacy styles; preserve the 760 × 590 popup and add a narrow preview layout.
- Replace manually maintained PDF vendor files with pinned package assets and reproducible packaging.

## Validation and recovery

Final results: **33 unit/hook tests and 22 browser tests passed**, including both native extension installation paths. Typed linting, formatting, strict TypeScript checks, and the production build passed. Production dependency audit found zero vulnerabilities. Visual review confirmed that all calendar rows and the Save action fit the editor; browser checks verify PDF support files and licenses at their runtime paths.

`npm run check` covers typed linting, formatting, unit/hook tests, strict TypeScript checking, and a production build. Browser tests cover save/reload/edit/cancel/delete/undo, focus/navigation, retained drafts, actual TXT/PDF extraction, review correction/selection, deduplication, backup downloads, legacy restore, and atomic failures.

Native Windows Edge tests load the actual MV3 extension at both `dist` and original root paths in isolated profiles. They check native storage, legacy ID preservation, CSP, local PDF workers, and no remote HTTP(S) requests or browser errors. Other browser workflows use isolated mock storage. Real user profiles are never modified. Screenshots are real rendered output.

The original app is archived at `../artifacts/PocketCalendar-before-react.zip`. Generated production assets are in `dist`; do not edit them by hand. Keep the existing installation path and reload the extension to retain its ID and data.

### Follow-up: extension module MIME error

The old root popup URL could open the Vite development shell and request raw `src/main.tsx` from Chrome, which serves TSX as `application/octet-stream` rather than compiling it. The source shell now lives at `src/popup.html`. Successful builds generate a root `popup.html` that loads compiled JavaScript with a `dist/` base, preserving both the old popup URL and the installation ID. PDF support assets resolve from the document base so both popup paths work.

All 33 unit/hook tests and 22 browser tests passed after this fix. Native regressions now check JavaScript module URLs and MIME types, the root popup, the previous direct `dist/popup.html` route, saved-event preservation, and PDF imports. The development endpoint was also verified to return transpiled `text/javascript`. Reload the extension on `chrome://extensions` and reopen the toolbar popup after updating.

## Versions and remaining limits

Pinned versions: React 19.3.1, TypeScript 6.0.3, Vite 8.3.5, PDF.js 6.5.438. TypeScript 7 is deferred because current TypeScript ESLint requires TypeScript below 6.1. The PDF.js legacy bundle supports the declared Chrome 125 minimum. [PDF.js support](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions#which-browsersenvironments-are-supported)

Production dependency audit: zero vulnerabilities. The development lint chain has one moderate minimatch advisory, propagated into 13 audit entries. It requires attacker-controlled patterns with optimization level 2 or higher; installed lint consumers use trusted project patterns at default level 1. A forced minimatch 11 override was avoided because the major release removes APIs and changes matching behavior. Revisit when upstream tooling adopts a compatible fix. [Advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249), [upstream changelog](https://raw.githubusercontent.com/isaacs/minimatch/v11.0.1/changelog.md).

Toolbar anchoring and outside-click dismissal remain manual checks. Unsaved drafts still end when the popup closes. OCR, recurrence/range expansion, implied dates, cross-year inference, synchronization, and notifications remain outside the existing feature set. Native smoke tests require installed Edge on Windows; other environments run the portable browser suite.
