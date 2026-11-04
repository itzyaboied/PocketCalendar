export type AppView = 'calendar' | 'import' | 'backup' | 'classes';

const VIEWS: { id: AppView; label: string }[] = [
  { id: 'calendar', label: 'Calendar' },
  { id: 'import', label: 'Import syllabus' },
  { id: 'backup', label: 'Backup' },
  { id: 'classes', label: 'Classes' },
];

interface AppNavigationProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
}

export function AppNavigation({ view, onNavigate }: AppNavigationProps) {
  return (
    <nav className="app-navigation" aria-label="Main navigation">
      {VIEWS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={`tab${view === id ? ' active' : ''}`}
          aria-current={view === id ? 'page' : undefined}
          onClick={() => onNavigate(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
