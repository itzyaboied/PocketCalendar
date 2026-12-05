import { useCallback, useEffect, useRef, useState } from 'react';
import { removeCustomTheme, upsertCustomTheme } from '../domain/themes';
import type {
  CustomThemeDraft,
  CustomThemeId,
  ThemeChoice,
  ThemeState,
} from '../domain/themes';
import {
  applyTheme,
  loadTheme,
  previewCustomTheme,
  readThemeHint,
  saveTheme,
} from '../services/theme-storage';

/** The chosen theme is saved before the new colors are shown. */
export function useTheme() {
  const [state, setState] = useState<ThemeState>(readThemeHint);
  const current = useRef(state);

  useEffect(() => {
    let active = true;
    loadTheme().then(
      (saved) => {
        if (!active) return;
        current.current = saved;
        setState(saved);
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

  async function commit(next: ThemeState) {
    await saveTheme(next);
    current.current = next;
    setState(next);
    applyTheme(next);
  }

  async function changeTheme(theme: ThemeChoice) {
    await commit({ ...current.current, theme });
  }

  /** Creates a theme, or updates the one with `id`, and switches to it. */
  async function saveCustomTheme(draft: CustomThemeDraft, id?: CustomThemeId) {
    await commit(upsertCustomTheme(current.current, draft, id));
  }

  async function deleteCustomTheme(id: CustomThemeId) {
    await commit(removeCustomTheme(current.current, id));
  }

  /** Pass a draft to try its colors; pass null to return to the saved theme. */
  const previewTheme = useCallback((draft: CustomThemeDraft | null) => {
    if (draft) previewCustomTheme(draft);
    else applyTheme(current.current);
  }, []);

  return {
    theme: state.theme,
    customThemes: state.customThemes,
    changeTheme,
    saveCustomTheme,
    deleteCustomTheme,
    previewTheme,
  };
}
