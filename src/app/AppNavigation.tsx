import type { LabelKey } from '../domain/labels';
import { useLabels } from '../hooks/useLabels';
import type { AppView } from './views';

export type { AppView };

/** Settings is reached from the header, so it has no tab. */
const TABS: { id: Exclude<AppView, 'settings'>; label: LabelKey }[] = [
  { id: 'calendar', label: 'tabCalendar' },
  { id: 'import', label: 'tabImport' },
  { id: 'backup', label: 'tabBackup' },
  { id: 'classes', label: 'tabClasses' },
];

interface AppNavigationProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
}

export function AppNavigation({ view, onNavigate }: AppNavigationProps) {
  const labels = useLabels();
  return (
    <nav className="app-navigation" aria-label="Main navigation">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          className={`tab${view === id ? ' active' : ''}`}
          aria-current={view === id ? 'page' : undefined}
          onClick={() => onNavigate(id)}
        >
          {labels[label]}
        </button>
      ))}
    </nav>
  );
}
