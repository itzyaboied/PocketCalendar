import { useState } from 'react';
import type { CalendarEvent, EventDraft } from '../domain/types';
import { CalendarView } from '../features/calendar/CalendarView';
import { ImportView } from '../features/import/ImportView';
import { BackupView } from '../features/backup/BackupView';
import { useEvents } from '../hooks/useEvents';
import { errorMessage } from '../services/errors';
import { AppHeader } from './AppHeader';
import { AppNavigation } from './AppNavigation';
import type { AppView } from './AppNavigation';
import { StatusBar } from './StatusBar';
import type { Notice } from './StatusBar';

export function App() {
  const calendar = useEvents();
  const [view, setView] = useState<AppView>('calendar');
  const [todayRequest, setTodayRequest] = useState(0);
  const [editorResetRequest, setEditorResetRequest] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);

  function notify(text: string, tone: 'success' | 'error' | 'info' = 'info') {
    setNotice({ text, tone });
  }

  function navigate(next: AppView) {
    setView(next);
    setNotice(null);
  }

  function goToToday() {
    navigate('calendar');
    setTodayRequest((value) => value + 1);
  }

  async function save(draft: EventDraft, id?: string) {
    await calendar.saveEvent(draft, id);
    notify('Event saved.', 'success');
  }

  async function remove(event: CalendarEvent) {
    await calendar.deleteEvent(event);
    setNotice({ text: 'Event deleted.', tone: 'success', undo: true });
  }

  async function undo() {
    try {
      await calendar.undoDelete();
      notify('Event restored.', 'success');
    } catch (error) {
      setNotice({
        text: `Could not undo: ${errorMessage(error)}`,
        tone: 'error',
        undo: true,
      });
    }
  }

  async function importEvents(drafts: readonly EventDraft[]) {
    const result = await calendar.importEvents(drafts);
    setView('calendar');
    setEditorResetRequest((value) => value + 1);
    notify(
      `${result.added} events added${result.skipped ? ` · ${result.skipped} duplicates skipped` : ''}.`,
      'success',
    );
  }

  async function restore(events: readonly CalendarEvent[]) {
    const result = await calendar.restoreEvents(events);
    notify(
      `${result.added} events restored${result.skipped ? ` · ${result.skipped} duplicates skipped` : ''}.`,
      'success',
    );
  }

  return (
    <main className="app-shell">
      <AppHeader
        onToday={goToToday}
        disabled={
          calendar.isLoading || calendar.isSaving || !!calendar.loadError
        }
      />
      <AppNavigation view={view} onNavigate={navigate} />
      {calendar.isLoading ? (
        <section className="view loading-state" aria-busy="true">
          <p role="status">Loading your calendar…</p>
        </section>
      ) : calendar.loadError ? (
        <section className="view load-error">
          <h2>Your calendar could not be loaded</h2>
          <p role="alert">{calendar.loadError}</p>
          <p>
            Your saved data has not been changed. Retry loading before making
            changes.
          </p>
          <button
            type="button"
            className="primary"
            onClick={calendar.retryLoad}
          >
            Retry loading
          </button>
        </section>
      ) : (
        <>
          <section
            className="view"
            data-view="calendar"
            hidden={view !== 'calendar'}
            aria-label="Calendar"
          >
            <CalendarView
              events={calendar.events}
              isSaving={calendar.isSaving}
              todayRequest={todayRequest}
              editorResetRequest={editorResetRequest}
              onSave={save}
              onDelete={remove}
            />
          </section>
          <section
            className="view"
            data-view="import"
            hidden={view !== 'import'}
            aria-label="Import syllabus"
          >
            <ImportView
              isSaving={calendar.isSaving}
              onImport={importEvents}
              onNotify={notify}
            />
          </section>
          <section
            className="view"
            data-view="backup"
            hidden={view !== 'backup'}
            aria-label="Backup"
          >
            <BackupView
              events={calendar.events}
              isSaving={calendar.isSaving}
              onRestore={restore}
              onNotify={notify}
            />
          </section>
        </>
      )}
      <StatusBar
        notice={notice}
        isSaving={calendar.isSaving}
        onUndo={() => void undo()}
      />
    </main>
  );
}
