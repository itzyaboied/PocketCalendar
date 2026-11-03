export interface Notice {
  text: string;
  tone: 'success' | 'error' | 'info';
  undo?: boolean;
}

interface StatusBarProps {
  notice: Notice | null;
  isSaving: boolean;
  onUndo: () => void;
}

export function StatusBar({ notice, isSaving, onUndo }: StatusBarProps) {
  return (
    <footer className="status-bar">
      <p
        className={`status-message${notice ? ` status-${notice.tone}` : ''}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {isSaving ? 'Saving changes…' : notice?.text}
        {!isSaving && notice?.undo && (
          <button type="button" onClick={onUndo}>
            Undo
          </button>
        )}
      </p>
      <span>Saved on this device · No account needed</span>
    </footer>
  );
}
