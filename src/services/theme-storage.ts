import { buildPalette, PALETTE_TOKENS } from '../domain/theme-palette';
import {
  DEFAULT_THEME,
  findCustomTheme,
  parseStoredThemeState,
} from '../domain/themes';
import type { CustomThemeDraft, ThemeState } from '../domain/themes';

// A synchronous copy so the popup opens in the chosen colors without a flash.
// Chrome storage stays the source of truth.
const HINT_KEY = 'pocket-calendar:theme';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.storage?.local;
}

export function readThemeHint(): ThemeState {
  try {
    const text = localStorage.getItem(HINT_KEY);
    if (text === null) return parseStoredThemeState({});
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      // Earlier versions stored just the theme name.
      value = { theme: text };
    }
    return parseStoredThemeState(
      typeof value === 'object' && value !== null ? value : {},
    );
  } catch {
    return { theme: DEFAULT_THEME, customThemes: [] };
  }
}

function writeThemeHint(state: ThemeState) {
  try {
    localStorage.setItem(HINT_KEY, JSON.stringify(state));
  } catch {
    // The hint only avoids a flash; the saved theme is still applied on load.
  }
}

function applyCustomColors(theme: CustomThemeDraft | null) {
  const root = document.documentElement;
  if (!theme) {
    for (const token of PALETTE_TOKENS) root.style.removeProperty(token);
    root.style.removeProperty('color-scheme');
    return;
  }
  const palette = buildPalette(theme.accent, theme.background);
  for (const token of PALETTE_TOKENS) {
    root.style.setProperty(token, palette.tokens[token]);
  }
  root.style.setProperty('color-scheme', palette.scheme);
}

/** Built-in themes use stylesheet palettes; custom ones set the tokens directly. */
export function applyTheme(state: ThemeState) {
  const custom = findCustomTheme(state);
  document.documentElement.dataset.theme = custom ? 'custom' : state.theme;
  applyCustomColors(custom);
}

/** Shows unsaved colors while the user is editing a custom theme. */
export function previewCustomTheme(theme: CustomThemeDraft) {
  document.documentElement.dataset.theme = 'custom';
  applyCustomColors(theme);
}

export async function loadTheme(): Promise<ThemeState> {
  if (!hasChromeStorage()) return readThemeHint();
  const data = await chrome.storage.local.get(['theme', 'customThemes']);
  const state = parseStoredThemeState(data);
  writeThemeHint(state);
  return state;
}

export async function saveTheme(state: ThemeState): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({
      theme: state.theme,
      customThemes: state.customThemes,
    });
  } else if (!import.meta.env.DEV) {
    throw new Error(
      'Chrome storage is unavailable. Your theme has not been saved.',
    );
  }
  writeThemeHint(state);
}
