interface AppHeaderProps {
  onToday: () => void;
  disabled: boolean;
}

export function AppHeader({ onToday, disabled }: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="identity">
        <svg className="brand-icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2" />
        </svg>
        <div>
          <h1>Pocket Calendar</h1>
          <p className="brand-subtitle">Your semester, at a glance.</p>
        </div>
      </div>
      <button
        type="button"
        className="today-button"
        onClick={onToday}
        disabled={disabled}
      >
        Today
      </button>
    </header>
  );
}
