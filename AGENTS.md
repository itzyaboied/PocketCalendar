# Pocket Calendar engineering guidance

- Use React and strict TypeScript for all new application code. UI belongs in TSX components; `src/popup.html` is the minimal Vite source entry. Root `popup.html` and `manifest.json` are generated compatibility outputs; never reference raw TSX from an installed extension page.
- Keep domain logic independent of React and browser APIs. Organize UI by feature under `src/features`, storage/PDF/download adapters under `src/services`, and application orchestration under `src/app`.
- Preserve the `chrome.storage.local` key `events`, existing event IDs, and version 1 backup compatibility. Do not clear or overwrite data after a failed load.
- Keep the toolbar popup, local-only processing, reviewed imports, bundled assets, Manifest V3 CSP, and storage-only permission.
- Validate unknown storage, backup, file, and form input before committing changes. Persist before reporting success.
- Run `npm run check` and `npm run test:e2e` for substantial changes. Build output in `dist` is the installable extension; do not hand-edit it.
