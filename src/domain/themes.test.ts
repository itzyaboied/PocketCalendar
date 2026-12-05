import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  MAX_CUSTOM_THEMES,
  parseStoredCustomThemes,
  parseStoredTheme,
  parseStoredThemeState,
  removeCustomTheme,
  THEMES,
  upsertCustomTheme,
  validateCustomThemeDraft,
} from './themes';
import type { CustomTheme, ThemeState } from './themes';

const autumn: CustomTheme = {
  id: 'custom:autumn',
  name: 'Autumn',
  accent: '#a8500f',
  background: '#fdf6e3',
};
const empty: ThemeState = { theme: 'ocean', customThemes: [] };

describe('stored theme parsing', () => {
  it('accepts every known theme', () => {
    for (const theme of THEMES) {
      expect(parseStoredTheme(theme.id)).toBe(theme.id);
    }
  });

  it('falls back to the default for missing or unknown values', () => {
    expect(parseStoredTheme(undefined)).toBe(DEFAULT_THEME);
    expect(parseStoredTheme('neon')).toBe(DEFAULT_THEME);
    expect(parseStoredTheme({ id: 'forest' })).toBe(DEFAULT_THEME);
  });

  it('accepts a custom theme only while it still exists', () => {
    expect(parseStoredTheme(autumn.id, [autumn])).toBe(autumn.id);
    expect(parseStoredTheme(autumn.id, [])).toBe(DEFAULT_THEME);
    expect(
      parseStoredThemeState({ theme: autumn.id, customThemes: [autumn] }),
    ).toEqual({ theme: autumn.id, customThemes: [autumn] });
  });
});

describe('custom themes', () => {
  it('normalizes a draft and rejects bad names or colors', () => {
    expect(
      validateCustomThemeDraft({
        name: '  Autumn   notes ',
        accent: '#A8500F',
        background: '#FDF6E3',
      }),
    ).toEqual({
      name: 'Autumn notes',
      accent: '#a8500f',
      background: '#fdf6e3',
    });
    for (const draft of [
      null,
      { ...autumn, name: '   ' },
      { ...autumn, name: 'x'.repeat(31) },
      { ...autumn, accent: 'red' },
      { ...autumn, background: '#fff' },
    ]) {
      expect(() => validateCustomThemeDraft(draft)).toThrow();
    }
  });

  it('skips damaged, duplicate, and excess saved themes', () => {
    expect(parseStoredCustomThemes('nope')).toEqual([]);
    expect(
      parseStoredCustomThemes([
        autumn,
        { ...autumn, name: 'Duplicate id' },
        { ...autumn, id: 'ocean' },
        { ...autumn, id: 'custom:bad', accent: 'javascript:alert(1)' },
        7,
      ]),
    ).toEqual([autumn]);
    const many = Array.from({ length: MAX_CUSTOM_THEMES + 5 }, (_, index) => ({
      ...autumn,
      id: `custom:${index}`,
    }));
    expect(parseStoredCustomThemes(many)).toHaveLength(MAX_CUSTOM_THEMES);
  });

  it('creates and selects a theme, then edits it in place', () => {
    const created = upsertCustomTheme(empty, autumn);
    expect(created.customThemes).toHaveLength(1);
    const id = created.theme;
    expect(id).toMatch(/^custom:.+/);
    expect(created.customThemes[0]).toEqual({ ...autumn, id });

    const edited = upsertCustomTheme(
      { ...created, theme: 'forest' },
      { ...autumn, name: 'Late autumn' },
      created.customThemes[0]?.id,
    );
    expect(edited.theme).toBe(id);
    expect(edited.customThemes).toEqual([
      { ...autumn, id, name: 'Late autumn' },
    ]);
    expect(() => upsertCustomTheme(empty, autumn, 'custom:gone')).toThrow();
  });

  it('refuses more than the maximum number of themes', () => {
    let state = empty;
    for (let index = 0; index < MAX_CUSTOM_THEMES; index += 1) {
      state = upsertCustomTheme(state, autumn);
    }
    expect(() => upsertCustomTheme(state, autumn)).toThrow(/up to/);
  });

  it('returns to the default when the theme in use is deleted', () => {
    const state: ThemeState = { theme: autumn.id, customThemes: [autumn] };
    expect(removeCustomTheme(state, autumn.id)).toEqual(empty);
    expect(
      removeCustomTheme({ ...state, theme: 'plum' }, autumn.id).theme,
    ).toBe('plum');
  });
});
