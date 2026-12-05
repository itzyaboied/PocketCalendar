import { useRef, useState } from 'react';
import type {
  CalendarEvent,
  ClassDefinition,
  EventDraft,
} from '../domain/types';
import { CalendarView } from '../features/calendar/CalendarView';
import { ImportView } from '../features/import/ImportView';
import { BackupView } from '../features/backup/BackupView';
import { ClassesView } from '../features/classes/ClassesView';
import type {
  CustomThemeDraft,
  CustomThemeId,
  ThemeChoice,
} from '../domain/themes';
import { LabelsContext, useLabelSettings } from '../hooks/useLabels';
import { SettingsView } from '../features/settings/SettingsView';
import { useEvents } from '../hooks/useEvents';
import { useTheme } from '../hooks/useTheme';
import { errorMessage } from '../services/errors';
import {
  readSessionChoice,
  writeSessionChoice,
} from '../services/popup-session';
import { AppHeader } from './AppHeader';
import { AppNavigation } from './AppNavigation';
import type { AppView } from './AppNavigation';
import { StatusBar } from './StatusBar';
import type { Notice } from './StatusBar';
import { APP_VIEWS } from './views';

export function App() {
  const calendar = useEvents();
  const themes = useTheme();
  const names = useLabelSettings();
  const { labels } = names;
  // Reopening the popup returns to the page the user was on.
  const [view, setView] = useState<AppView>(() =>
    readSessionChoice('view', APP_VIEWS, 'calendar'),
  );
  const lastPage = useRef<Exclude<AppView, 'settings'>>(
    view === 'settings' ? 'calendar' : view,
  );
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

  async function saveCustomTheme(draft: CustomThemeDraft, id?: CustomThemeId) {
    await themes.saveCustomTheme(draft, id);
    notify(`Theme "${draft.name}" saved.`, 'success');
  }

  async function deleteCustomTheme(id: CustomThemeId) {
    await themes.deleteCustomTheme(id);
    notify('Custom theme deleted.', 'success');
  }

  async function selectTheme(next: ThemeChoice) {
    try {
      await themes.changeTheme(next);
    } catch (error) {
      notify(`Could not change theme: ${errorMessage(error)}`, 'error');
    }
  }

  function showView(next: AppView) {
    setView(next);
    writeSessionChoice('view', next);
  }

  function navigate(next: AppView) {
    showView(next);
    setNotice(null);
  }

  /** The gear opens Settings, and closes it back to the page you came from. */
  function toggleSettings() {
    if (view === 'settings') {
      navigate(lastPage.current);
    } else {
      lastPage.current = view;
      navigate('settings');
    }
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
    showView('calendar');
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
    <LabelsContext value={labels}>
      <main className="app-shell">
        <AppHeader
          onToday={goToToday}
          disabled={
            calendar.isLoading || calendar.isSaving || !!calendar.loadError
          }
          theme={themes.theme}
          customThemes={themes.customThemes}
          onThemeChange={(next) => void selectTheme(next)}
          onSaveCustomTheme={saveCustomTheme}
          onDeleteCustomTheme={deleteCustomTheme}
          onPreviewTheme={themes.previewTheme}
          settingsOpen={view === 'settings'}
          onToggleSettings={toggleSettings}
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
              aria-label={labels.tabCalendar}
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
              aria-label={labels.tabImport}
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
              aria-label={labels.tabBackup}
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
              aria-label={labels.tabClasses}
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
        {/* Settings stays usable even if the calendar failed to load. */}
        <section
          className="view"
          data-view="settings"
          hidden={view !== 'settings'}
          aria-label="Settings"
        >
          <SettingsView
            key={JSON.stringify(names.overrides)}
            overrides={names.overrides}
            onSave={names.save}
            onNotify={notify}
          />
        </section>
        <StatusBar
          notice={notice}
          isSaving={calendar.isSaving}
          onUndo={() => void undo()}
        />
      </main>
    </LabelsContext>
  );
}
