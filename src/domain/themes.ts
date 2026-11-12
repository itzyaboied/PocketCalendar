export const THEMES = [
  { id: 'ocean', name: 'Ocean', swatch: '#284cc2' },
  { id: 'forest', name: 'Forest', swatch: '#1f6b45' },
  { id: 'plum', name: 'Plum', swatch: '#6a3fb5' },
  { id: 'rose', name: 'Rose', swatch: '#b02a5b' },
  { id: 'sunset', name: 'Sunset', swatch: '#a8500f' },
  { id: 'midnight', name: 'Midnight', swatch: '#141b2b' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const DEFAULT_THEME: ThemeId = 'ocean';

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

/** A missing or unknown saved theme falls back to the default look. */
export function parseStoredTheme(value: unknown): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME;
}
