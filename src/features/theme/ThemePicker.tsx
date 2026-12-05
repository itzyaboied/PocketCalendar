import { useId, useRef, useState } from 'react';
import { MAX_CUSTOM_THEMES, THEMES } from '../../domain/themes';
import type {
  CustomTheme,
  CustomThemeDraft,
  CustomThemeId,
  ThemeChoice,
} from '../../domain/themes';
import { ThemeEditorDialog } from './ThemeEditorDialog';

interface ThemePickerProps {
  theme: ThemeChoice;
  customThemes: readonly CustomTheme[];
  onChange: (theme: ThemeChoice) => void;
  onSaveCustom: (draft: CustomThemeDraft, id?: CustomThemeId) => Promise<void>;
  onDeleteCustom: (id: CustomThemeId) => Promise<void>;
  onPreview: (draft: CustomThemeDraft | null) => void;
}

export function ThemePicker({
  theme,
  customThemes,
  onChange,
  onSaveCustom,
  onDeleteCustom,
  onPreview,
}: ThemePickerProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<CustomTheme | 'new' | null>(null);
  const full = customThemes.length >= MAX_CUSTOM_THEMES;

  /** The editor is a dialog, so color pickers cannot dismiss the menu under it. */
  function openEditor(target: CustomTheme | 'new') {
    if (popover.current?.matches(':popover-open')) {
      popover.current.hidePopover();
    }
    setEditing(target);
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="theme-button"
        popoverTarget={id}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1-1.7-1-3 0-1.1.9-2 2-2h2a4 4 0 0 0 4-4c0-3.9-4-7-9-7Z" />
          <path d="M7.5 12h.01M9.5 8h.01M14.5 7.5h.01" />
        </svg>
        Change theme
      </button>
      <div id={id} ref={popover} className="theme-popover" popover="auto">
        <fieldset className="theme-options">
          <legend>Change theme</legend>
          {THEMES.map((option) => (
            <label key={option.id} className="theme-option">
              <input
                type="radio"
                name={`${id}-theme`}
                value={option.id}
                checked={theme === option.id}
                onChange={() => onChange(option.id)}
              />
              <span
                className="theme-swatch"
                style={{ background: option.swatch }}
                aria-hidden="true"
              />
              {option.name}
            </label>
          ))}
          {customThemes.length > 0 && (
            <p className="theme-section" id={`${id}-custom`}>
              Your themes
            </p>
          )}
          {customThemes.map((option) => (
            <div key={option.id} className="theme-custom-row">
              <label className="theme-option">
                <input
                  type="radio"
                  name={`${id}-theme`}
                  value={option.id}
                  checked={theme === option.id}
                  onChange={() => onChange(option.id)}
                />
                <span
                  className="theme-swatch"
                  style={{
                    background: `linear-gradient(135deg, ${option.accent} 50%, ${option.background} 50%)`,
                  }}
                  aria-hidden="true"
                />
                <span className="theme-option-name">{option.name}</span>
              </label>
              <button
                type="button"
                className="theme-edit"
                aria-label={`Edit ${option.name}`}
                title={`Edit ${option.name}`}
                onClick={() => openEditor(option)}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m4 16 .8-3.4L13.5 4l2.5 2.5-8.6 8.7L4 16Z" />
                </svg>
              </button>
            </div>
          ))}
        </fieldset>
        <button
          type="button"
          className="theme-create"
          disabled={full}
          onClick={() => openEditor('new')}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 4v12M4 10h12" />
          </svg>
          Create custom theme…
        </button>
        {full && (
          <p className="hint theme-full">
            You have {MAX_CUSTOM_THEMES} custom themes. Delete one to add
            another.
          </p>
        )}
      </div>
      {editing && (
        <ThemeEditorDialog
          key={editing === 'new' ? 'new' : editing.id}
          theme={editing === 'new' ? null : editing}
          onSave={onSaveCustom}
          onDelete={onDeleteCustom}
          onPreview={onPreview}
          onClose={() => {
            setEditing(null);
            button.current?.focus();
          }}
        />
      )}
    </>
  );
}
