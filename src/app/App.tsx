import { useState } from 'react';
import type {
  CalendarEvent,
  ClassDefinition,
  EventDraft,
} from '../domain/types';
import { CalendarView } from '../features/calendar/CalendarView';
import { ImportView } from '../features/import/ImportView';
import { BackupView } from '../features/backup/BackupView';
import { ClassesView } from '../features/classes/ClassesView';
import type { ThemeId } from '../domain/themes';
import { useEvents } from '../hooks/useEvents';
import { useTheme } from '../hooks/useTheme';
import { errorMessage } from '../services/errors';
import { AppHeader } from './AppHeader';
import { AppNavigation } from './AppNavigation';
import type { AppView } from './AppNavigation';
import { StatusBar } from './StatusBar';
import type { Notice } from './StatusBar';

export function App() {
  const calendar = useEvents();
  const { theme, changeTheme } = useTheme();
  const [view, setView] = useState<AppView>('calendar');
  const [todayRequest, setTodayRequest] = useState(0);
  const [focusRequest, setFocusRequest] = useState<{
    date: string;
    version: number;
  } | null>(null);
  const [editorResetRequest, setEditorResetRequest] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);

  function notify(text: string, tone: 'success' | 'error' | 'info' = 'info') {
    setNotice({ text, tone });
  }

  async function selectTheme(next: ThemeId) {
    try {
      await changeTheme(next);
    } catch (error) {
      notify(`Could not change theme: ${errorMessage(error)}`, 'error');
    }
  }

  function navigate(next: AppView) {
    setView(next);
    setNotice(null);
  }

  function goToToday() {
    navigate('calendar');
    setFocusRequest(null);
    setTodayRequest((value) => value + 1);
  }

  function showInCalendar(date: string) {
    navigate('calendar');
    setFocusRequest((current) => ({
      date,
      version: (current?.version ?? 0) + 1,
    }));
  }

  function countLabel(count: number) {
    return `${count} ${count === 1 ? 'event' : 'events'}`;
  }

  async function clearClass(name: string) {
    const count = await calendar.clearClassEvents(name);
    setNotice({
      text: `${countLabel(count)} deleted from ${name || 'Unassigned events'}.`,
      tone: 'success',
      undo: true,
    });
  }

  async function deleteClass(name: string) {
    const count = await calendar.deleteClass(name, 'delete-events');
    setNotice({
      text: `${name} and its ${countLabel(count)} deleted.`,
      tone: 'success',
      undo: true,
    });
  }

  async function duplicateEvent(id: string) {
    await calendar.duplicateEvent(id);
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
      notify('Changes undone.', 'success');
    } catch (error) {
      setNotice({
        text: `Could not undo: ${errorMessage(error)}`,
        tone: 'error',
        undo: true,
      });
    }
  }

  async function importEvents(
    drafts: readonly EventDraft[],
    classDefinition: ClassDefinition,
  ) {
    const result = await calendar.importEvents(drafts, classDefinition);
    setView('calendar');
    setEditorResetRequest((value) => value + 1);
    notify(
      `${result.added} events added${result.skipped ? ` · ${result.skipped} duplicates skipped` : ''}.`,
      'success',
    );
  }

  async function restore(
    events: readonly CalendarEvent[],
    classes?: readonly ClassDefinition[],
  ) {
    const result = await calendar.restoreEvents(events, classes);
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
        theme={theme}
        onThemeChange={(next) => void selectTheme(next)}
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
              classes={calendar.classes}
              isSaving={calendar.isSaving}
              todayRequest={todayRequest}
              focusRequest={focusRequest}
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
              classes={calendar.classes}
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
              classes={calendar.classes}
              isSaving={calendar.isSaving}
              onRestore={restore}
              onNotify={notify}
            />
          </section>
          <section
            className="view"
            data-view="classes"
            hidden={view !== 'classes'}
            aria-label="Classes"
          >
            <ClassesView
              events={calendar.events}
              classes={calendar.classes}
              isSaving={calendar.isSaving}
              onColorChange={calendar.saveClassColor}
              onNotify={notify}
              onSaveEvent={calendar.saveEvent}
              onDeleteEvent={remove}
              onClearClass={clearClass}
              onDeleteClass={deleteClass}
              onChangeClass={calendar.changeEventClass}
              onMoveDate={calendar.moveEventDate}
              onDuplicate={duplicateEvent}
              onShowInCalendar={showInCalendar}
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
