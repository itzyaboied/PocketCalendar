import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, parseStoredTheme, THEMES } from './themes';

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
});
