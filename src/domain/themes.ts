import { isHexColor } from './theme-palette';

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

export type CustomThemeId = `custom:${string}`;

/** A user-made theme: two picked colors; the rest of the palette is derived. */
export interface CustomTheme {
  id: CustomThemeId;
  name: string;
  accent: string;
  background: string;
}

export type CustomThemeDraft = Omit<CustomTheme, 'id'>;

/** Either a built-in theme or one of the user's custom themes. */
export type ThemeChoice = ThemeId | CustomThemeId;

export interface ThemeState {
  theme: ThemeChoice;
  customThemes: CustomTheme[];
}

export const MAX_CUSTOM_THEMES = 12;
export const MAX_THEME_NAME_LENGTH = 30;

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

function isCustomThemeId(value: unknown): value is CustomThemeId {
  return (
    typeof value === 'string' &&
    value.startsWith('custom:') &&
    value.length > 'custom:'.length &&
    value.length <= 80
  );
}

/** Normalizes what the editor submits, or explains what is wrong with it. */
export function validateCustomThemeDraft(value: unknown): CustomThemeDraft {
  if (typeof value !== 'object' || value === null) {
    throw new Error('Enter a name and choose two colors.');
  }
  const { name, accent, background } = value as Record<string, unknown>;
  const cleanName =
    typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
  if (!cleanName || cleanName.length > MAX_THEME_NAME_LENGTH) {
    throw new Error(
      `Enter a theme name between 1 and ${MAX_THEME_NAME_LENGTH} characters.`,
    );
  }
  if (!isHexColor(accent) || !isHexColor(background)) {
    throw new Error('Choose a valid accent and background color.');
  }
  return {
    name: cleanName,
    accent: accent.toLowerCase(),
    background: background.toLowerCase(),
  };
}

/** Saved custom themes are untrusted: bad or duplicate entries are skipped. */
export function parseStoredCustomThemes(value: unknown): CustomTheme[] {
  if (!Array.isArray(value)) return [];
  const themes: CustomTheme[] = [];
  const ids = new Set<string>();
  for (const entry of value as unknown[]) {
    if (themes.length >= MAX_CUSTOM_THEMES) break;
    if (typeof entry !== 'object' || entry === null) continue;
    const { id } = entry as Record<string, unknown>;
    if (!isCustomThemeId(id) || ids.has(id)) continue;
    try {
      themes.push({ id, ...validateCustomThemeDraft(entry) });
      ids.add(id);
    } catch {
      // Skip a damaged entry rather than losing the user's other themes.
    }
  }
  return themes;
}

/** A missing or unknown saved theme falls back to the default look. */
export function parseStoredTheme(
  value: unknown,
  customThemes: readonly CustomTheme[] = [],
): ThemeChoice {
  if (isThemeId(value)) return value;
  return customThemes.find((theme) => theme.id === value)?.id ?? DEFAULT_THEME;
}

export function parseStoredThemeState(value: {
  theme?: unknown;
  customThemes?: unknown;
}): ThemeState {
  const customThemes = parseStoredCustomThemes(value.customThemes);
  return { theme: parseStoredTheme(value.theme, customThemes), customThemes };
}

export function findCustomTheme(state: ThemeState): CustomTheme | null {
  return state.customThemes.find((theme) => theme.id === state.theme) ?? null;
}

/** Adds a new custom theme, or updates one in place, and selects it. */
export function upsertCustomTheme(
  state: ThemeState,
  draft: unknown,
  id?: CustomThemeId,
): ThemeState {
  const clean = validateCustomThemeDraft(draft);
  if (id !== undefined) {
    if (!state.customThemes.some((theme) => theme.id === id)) {
      throw new Error('This theme no longer exists.');
    }
    return {
      theme: id,
      customThemes: state.customThemes.map((theme) =>
        theme.id === id ? { id, ...clean } : theme,
      ),
    };
  }
  if (state.customThemes.length >= MAX_CUSTOM_THEMES) {
    throw new Error(
      `You can keep up to ${MAX_CUSTOM_THEMES} custom themes. Delete one to add another.`,
    );
  }
  const created: CustomTheme = {
    id: `custom:${crypto.randomUUID()}`,
    ...clean,
  };
  return { theme: created.id, customThemes: [...state.customThemes, created] };
}

/** Deleting the theme in use returns to the default look. */
export function removeCustomTheme(
  state: ThemeState,
  id: CustomThemeId,
): ThemeState {
  return {
    theme: state.theme === id ? DEFAULT_THEME : state.theme,
    customThemes: state.customThemes.filter((theme) => theme.id !== id),
  };
}
