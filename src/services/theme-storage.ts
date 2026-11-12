import { parseStoredTheme } from '../domain/themes';
import type { ThemeId } from '../domain/themes';

// A synchronous copy so the popup opens in the chosen colors without a flash.
// Chrome storage stays the source of truth.
const HINT_KEY = 'pocket-calendar:theme';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.storage?.local;
}

export function readThemeHint(): ThemeId {
  try {
    return parseStoredTheme(localStorage.getItem(HINT_KEY) ?? undefined);
  } catch {
    return parseStoredTheme(undefined);
  }
}

function writeThemeHint(theme: ThemeId) {
  try {
    localStorage.setItem(HINT_KEY, theme);
  } catch {
    // The hint only avoids a flash; the saved theme is still applied on load.
  }
}

export function applyTheme(theme: ThemeId) {
  document.documentElement.dataset.theme = theme;
}

export async function loadTheme(): Promise<ThemeId> {
  if (!hasChromeStorage()) return readThemeHint();
  const data = await chrome.storage.local.get('theme');
  const theme = parseStoredTheme(data.theme);
  writeThemeHint(theme);
  return theme;
}

export async function saveTheme(theme: ThemeId): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ theme });
  } else if (!import.meta.env.DEV) {
    throw new Error(
      'Chrome storage is unavailable. Your theme has not been saved.',
    );
  }
  writeThemeHint(theme);
}
