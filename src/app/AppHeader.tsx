import type {
  CustomTheme,
  CustomThemeDraft,
  CustomThemeId,
  ThemeChoice,
} from '../domain/themes';
import bookmarkLogo from '../assets/bookmark-blue.svg';
import { ThemePicker } from '../features/theme/ThemePicker';
import { useLabels } from '../hooks/useLabels';

interface AppHeaderProps {
  onToday: () => void;
  disabled: boolean;
  theme: ThemeChoice;
  customThemes: readonly CustomTheme[];
  onThemeChange: (theme: ThemeChoice) => void;
  onSaveCustomTheme: (
    draft: CustomThemeDraft,
    id?: CustomThemeId,
  ) => Promise<void>;
  onDeleteCustomTheme: (id: CustomThemeId) => Promise<void>;
  onPreviewTheme: (draft: CustomThemeDraft | null) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
}

export function AppHeader({
  onToday,
  disabled,
  theme,
  customThemes,
  onThemeChange,
  onSaveCustomTheme,
  onDeleteCustomTheme,
  onPreviewTheme,
  settingsOpen,
  onToggleSettings,
}: AppHeaderProps) {
  const labels = useLabels();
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
          <p className="brand-subtitle">{labels.subtitle}</p>
        </div>
      </div>
      <div className="header-actions">
        <ThemePicker
          theme={theme}
          customThemes={customThemes}
          onChange={onThemeChange}
          onSaveCustom={onSaveCustomTheme}
          onDeleteCustom={onDeleteCustomTheme}
          onPreview={onPreviewTheme}
        />
        <button
          type="button"
          className="today-button"
          onClick={onToday}
          disabled={disabled}
        >
          Today
        </button>
        <button
          type="button"
          className="settings-button"
          aria-label="Settings"
          aria-current={settingsOpen ? 'page' : undefined}
          title={settingsOpen ? 'Close settings' : 'Settings'}
          onClick={onToggleSettings}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>
    </header>
  );
}
