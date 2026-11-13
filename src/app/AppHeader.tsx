import type { ThemeId } from '../domain/themes';
import bookmarkLogo from '../assets/bookmark-blue.svg';
import { ThemePicker } from '../features/theme/ThemePicker';

interface AppHeaderProps {
  onToday: () => void;
  disabled: boolean;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

export function AppHeader({
  onToday,
  disabled,
  theme,
  onThemeChange,
}: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="identity">
        <img
          className="brand-icon"
          src={bookmarkLogo}
          width={34}
          height={34}
          alt=""
        />
        <div>
          <h1>Pocket Calendar</h1>
          <p className="brand-subtitle">Your semester, at a glance.</p>
        </div>
      </div>
      <div className="header-actions">
        <ThemePicker theme={theme} onChange={onThemeChange} />
        <button
          type="button"
          className="today-button"
          onClick={onToday}
          disabled={disabled}
        >
          Today
        </button>
      </div>
    </header>
  );
}
