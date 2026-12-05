import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { buildPalette } from '../../domain/theme-palette';
import {
  MAX_THEME_NAME_LENGTH,
  validateCustomThemeDraft,
} from '../../domain/themes';
import type {
  CustomTheme,
  CustomThemeDraft,
  CustomThemeId,
} from '../../domain/themes';
import { errorMessage } from '../../services/errors';
import { useDialogAction } from '../../hooks/useDialogAction';
import { ModalShell } from '../classes/ClassActionDialogs';

interface ThemeEditorDialogProps {
  /** The theme being edited, or null to create a new one. */
  theme: CustomTheme | null;
  onSave: (draft: CustomThemeDraft, id?: CustomThemeId) => Promise<void>;
  onDelete: (id: CustomThemeId) => Promise<void>;
  /** Shows unsaved colors on the whole app; null restores the saved theme. */
  onPreview: (draft: CustomThemeDraft | null) => void;
  onClose: () => void;
}

const NEW_THEME = { accent: '#0f766e', background: '#ffffff' };

export function ThemeEditorDialog({
  theme,
  onSave,
  onDelete,
  onPreview,
  onClose,
}: ThemeEditorDialogProps) {
  const id = useId();
  const [name, setName] = useState(theme?.name ?? '');
  const [accent, setAccent] = useState(theme?.accent ?? NEW_THEME.accent);
  const [background, setBackground] = useState(
    theme?.background ?? NEW_THEME.background,
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const action = useDialogAction(false);
  const palette = buildPalette(accent, background);
  const accentAdjusted = palette.tokens['--blue'] !== accent.toLowerCase();

  // The whole popup previews the colors while they are being chosen.
  useEffect(() => {
    onPreview({ name: 'Preview', accent, background });
  }, [accent, background, onPreview]);

  function submit(formEvent: FormEvent<HTMLFormElement>, close: () => void) {
    formEvent.preventDefault();
    let draft: CustomThemeDraft;
    try {
      draft = validateCustomThemeDraft({ name, accent, background });
      setNameError(null);
    } catch (cause) {
      setNameError(errorMessage(cause));
      return;
    }
    void action.run(() => onSave(draft, theme?.id), close);
  }

  return (
    <ModalShell
      title={theme ? 'Edit custom theme' : 'Create custom theme'}
      description="Pick an accent and a background. Text and borders are matched automatically so everything stays readable."
      busy={action.busy}
      className="theme-editor-dialog"
      onClose={() => {
        onPreview(null);
        onClose();
      }}
    >
      {(close) => (
        <form onSubmit={(formEvent) => submit(formEvent, close)}>
          <label htmlFor={`${id}-name`}>
            Theme name
            <input
              autoFocus
              id={`${id}-name`}
              name="themeName"
              value={name}
              required
              pattern=".*\S.*"
              maxLength={MAX_THEME_NAME_LENGTH}
              placeholder="e.g. Autumn notes"
              disabled={action.busy}
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? `${id}-name-error` : undefined}
              onInvalid={(invalid) => {
                invalid.preventDefault();
                setNameError(
                  `Enter a theme name between 1 and ${MAX_THEME_NAME_LENGTH} characters.`,
                );
                invalid.currentTarget.focus();
              }}
              onChange={(change) => {
                setName(change.currentTarget.value);
                setNameError(null);
                action.clearError();
              }}
            />
          </label>
          {nameError && (
            <p className="field-error" role="alert" id={`${id}-name-error`}>
              {nameError}
            </p>
          )}
          <div className="theme-color-fields">
            <label htmlFor={`${id}-accent`}>
              Accent color
              <input
                id={`${id}-accent`}
                name="themeAccent"
                type="color"
                value={accent}
                disabled={action.busy}
                onChange={(change) => setAccent(change.currentTarget.value)}
              />
            </label>
            <label htmlFor={`${id}-background`}>
              Background color
              <input
                id={`${id}-background`}
                name="themeBackground"
                type="color"
                value={background}
                disabled={action.busy}
                onChange={(change) => setBackground(change.currentTarget.value)}
              />
            </label>
          </div>
          <div className="theme-preview" aria-hidden="true">
            <strong>Biology exam</strong>
            <span>09:00 · Biology 101</span>
            <div>
              <span className="theme-preview-day">14</span>
              <span className="theme-preview-chip">Today</span>
              <span className="theme-preview-button">Save event</span>
            </div>
          </div>
          <p className="hint theme-adjust-hint">
            {accentAdjusted
              ? 'The accent was shifted slightly so text and buttons stay readable on this background.'
              : 'This preview, and the calendar behind it, show your colors live.'}
          </p>
          {action.error && (
            <p className="field-error" role="alert">
              {action.error}
            </p>
          )}
          <div className="class-dialog-actions">
            {theme && (
              <button
                type="button"
                className="theme-delete"
                disabled={action.busy}
                onClick={() => void action.run(() => onDelete(theme.id), close)}
              >
                Delete theme
              </button>
            )}
            <button type="button" disabled={action.busy} onClick={close}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={action.busy}>
              {action.busy ? 'Saving…' : 'Save theme'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
