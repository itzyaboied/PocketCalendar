import { useEffect, useState } from 'react';
import type { ThemeId } from '../domain/themes';
import {
  applyTheme,
  loadTheme,
  readThemeHint,
  saveTheme,
} from '../services/theme-storage';

/** The chosen theme is saved before the new colors are shown. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>(readThemeHint);

  useEffect(() => {
    let active = true;
    loadTheme().then(
      (saved) => {
        if (!active) return;
        setTheme(saved);
        applyTheme(saved);
      },
      () => {
        // Keep the current colors; the calendar itself reports storage problems.
      },
    );
    return () => {
      active = false;
    };
  }, []);

  async function changeTheme(next: ThemeId) {
    await saveTheme(next);
    setTheme(next);
    applyTheme(next);
  }

  return { theme, changeTheme };
}
