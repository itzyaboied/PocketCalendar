import { useId } from 'react';
import { THEMES } from '../../domain/themes';
import type { ThemeId } from '../../domain/themes';

interface ThemePickerProps {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
}

export function ThemePicker({ theme, onChange }: ThemePickerProps) {
  const id = useId();

  return (
    <>
      <button type="button" className="theme-button" popoverTarget={id}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1-1.7-1-3 0-1.1.9-2 2-2h2a4 4 0 0 0 4-4c0-3.9-4-7-9-7Z" />
          <path d="M7.5 12h.01M9.5 8h.01M14.5 7.5h.01" />
        </svg>
        Change theme
      </button>
      <div id={id} className="theme-popover" popover="auto">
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
        </fieldset>
      </div>
    </>
  );
}
