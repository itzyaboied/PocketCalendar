import { useId, useState } from 'react';
import type { CalendarMode } from '../../domain/calendar-view';
import type { EventDraftSession } from '../../domain/popup-session';
import { occursOn } from '../../domain/recurrence';
import { fromIsoDate, startOfMonth, toIsoDate } from '../../domain/dates';
import type {
  CalendarEvent,
  ClassDefinition,
  EventDraft,
} from '../../domain/types';
import { CalendarGrid } from './CalendarGrid';
import { CalendarToolbar } from './CalendarToolbar';
import { AgendaView } from './AgendaView';
import { DayEditor } from './DayEditor';
import { EditorDrawer } from './EditorDrawer';
import { YearView } from './YearView';
import {
  readEventDraft,
  readSessionChoice,
  writeSessionChoice,
} from '../../services/popup-session';

const CALENDAR_MODES: readonly CalendarMode[] = [
  'day',
  'week',
  'month',
  'year',
];
const EDITOR_OPEN_KEY = 'pocket-calendar:editor-open';
const CREATE_OPEN_KEY = 'pocket-calendar:create-open';

/** Per-device conveniences: storage may be unavailable, so default to open. */
function readOpen(key: string): boolean {
  try {
    return localStorage.getItem(key) !== 'false';
  } catch {
    return true;
  }
}

function writeOpen(key: string, open: boolean) {
  try {
    localStorage.setItem(key, String(open));
  } catch {
    // Not remembering the panel state is harmless.
  }
}

/** Panel open/closed state that survives remounts and popup reopening. */
function useRememberedOpen(key: string) {
  const [open, setOpen] = useState(() => readOpen(key));
  function change(next: boolean) {
    setOpen(next);
    writeOpen(key, next);
  }
  return [open, change] as const;
}

interface CalendarViewProps {
  events: readonly CalendarEvent[];
  classes: readonly ClassDefinition[];
  isSaving: boolean;
  todayRequest: number;
  /** Opens the calendar on a chosen date, e.g. from the Classes tab. */
  focusRequest?: { date: string; version: number } | null;
  editorResetRequest: number;
  onSave: (draft: EventDraft, id?: string) => Promise<void>;
  onDelete: (event: CalendarEvent) => Promise<void>;
}

type CalendarWorkspaceProps = Omit<
  CalendarViewProps,
  'todayRequest' | 'focusRequest'
> & {
  initialDate?: string;
  restoredDraft: EventDraftSession | null;
  editorOpen: boolean;
  onEditorOpenChange: (open: boolean) => void;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
  mode: CalendarMode;
  onModeChange: (mode: CalendarMode) => void;
};

/** Remounting the workspace makes Today an explicit reset of navigation and drafts. */
export function CalendarView({
  todayRequest,
  focusRequest,
  ...props
}: CalendarViewProps) {
  const [mode, setMode] = useState<CalendarMode>(() =>
    readSessionChoice('calendar-mode', CALENDAR_MODES, 'month'),
  );
  // Read once per popup opening: Today or a jump from Classes starts fresh.
  const [storedDraft] = useState(readEventDraft);
  const restoredDraft =
    todayRequest === 0 && !focusRequest ? storedDraft : null;
  const initialDate = focusRequest?.date ?? restoredDraft?.selectedDate;

  function changeMode(next: CalendarMode) {
    setMode(next);
    writeSessionChoice('calendar-mode', next);
  }

  const [editorOpen, setEditorOpen] = useRememberedOpen(EDITOR_OPEN_KEY);
  const [createOpen, setCreateOpen] = useRememberedOpen(CREATE_OPEN_KEY);

  return (
    <CalendarWorkspace
      key={`${todayRequest}:${focusRequest?.version ?? 0}`}
      {...props}
      {...(initialDate ? { initialDate } : {})}
      restoredDraft={restoredDraft}
      mode={mode}
      onModeChange={changeMode}
      editorOpen={editorOpen}
      onEditorOpenChange={setEditorOpen}
      createOpen={createOpen}
      onCreateOpenChange={setCreateOpen}
    />
  );
}

function CalendarWorkspace({
  events,
  classes,
  isSaving,
  editorResetRequest,
  onSave,
  onDelete,
  mode,
  onModeChange,
  initialDate,
  restoredDraft,
  editorOpen,
  onEditorOpenChange,
  createOpen,
  onCreateOpenChange,
}: CalendarWorkspaceProps) {
  const headingId = useId();
  const panelId = useId();
  const [today] = useState(() => toIsoDate(new Date()));
  const [selected, setSelected] = useState(initialDate ?? today);
  const [date, setDate] = useState(() => fromIsoDate(initialDate ?? today));
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [editRequest, setEditRequest] = useState<{
    event: CalendarEvent;
    resetVersion: number;
  } | null>(null);
  // Events at the same time keep the order they were added in.
  const dayEvents = events
    .filter((event) => occursOn(event, selected))
    .sort((left, right) => left.time.localeCompare(right.time));

  function selectDate(date: string) {
    setSelected(date);
    setDate(fromIsoDate(date));
    setEditRequest(null);
    setSelectionVersion((current) => current + 1);
  }

  /** A repeating event is edited from the day it was opened on. */
  function editEvent(event: CalendarEvent, onDate = event.date) {
    setSelected(onDate);
    setDate(fromIsoDate(onDate));
    setEditRequest({ event, resetVersion: editorResetRequest });
    setSelectionVersion((current) => current + 1);
    // Editing needs the form, so reveal both the drawer and the create sheet.
    onEditorOpenChange(true);
    onCreateOpenChange(true);
  }

  function changeMode(next: CalendarMode) {
    if (next === mode) return;
    // Agendas follow the selected day without remounting its unsaved form.
    if (next === 'day' || next === 'week') setDate(fromIsoDate(selected));
    onModeChange(next);
  }

  function navigate(next: Date) {
    if (mode === 'day' || mode === 'week') selectDate(toIsoDate(next));
    else setDate(next);
  }

  function selectMonth(month: number) {
    selectDate(toIsoDate(new Date(date.getFullYear(), month, 1, 12)));
    onModeChange('month');
  }

  async function saveEvent(draft: EventDraft, id?: string) {
    await onSave(draft, id);
    // Stay on the open day when the saved event still falls on it.
    selectDate(occursOn(draft, selected) ? selected : draft.date);
  }

  return (
    <div className="layout">
      <div className="calendar-main">
        <CalendarToolbar
          date={date}
          mode={mode}
          headingId={headingId}
          disabled={isSaving}
          onModeChange={changeMode}
          onNavigate={navigate}
        />
        {mode === 'month' ? (
          <CalendarGrid
            month={startOfMonth(date)}
            headingId={headingId}
            selected={selected}
            today={today}
            events={events}
            classes={classes}
            disabled={isSaving}
            onSelect={selectDate}
          />
        ) : mode === 'year' ? (
          <YearView
            date={date}
            selected={selected}
            today={today}
            events={events}
            disabled={isSaving}
            onSelectMonth={selectMonth}
          />
        ) : (
          <AgendaView
            mode={mode}
            date={date}
            selected={selected}
            today={today}
            events={events}
            disabled={isSaving}
            onSelect={selectDate}
            onEdit={editEvent}
          />
        )}
      </div>
      <EditorDrawer
        open={editorOpen}
        panelId={panelId}
        onOpenChange={onEditorOpenChange}
      >
        <DayEditor
          key={`${selected}:${selectionVersion}:${editorResetRequest}`}
          selectedDate={selected}
          events={dayEvents}
          initialEditingEvent={
            editRequest?.resetVersion === editorResetRequest
              ? editRequest.event
              : null
          }
          isSaving={isSaving}
          onSave={saveEvent}
          onDelete={onDelete}
          panelId={panelId}
          createOpen={createOpen}
          onCreateOpenChange={onCreateOpenChange}
          restoredDraft={
            selectionVersion === 0 && editorResetRequest === 0
              ? restoredDraft
              : null
          }
        />
      </EditorDrawer>
    </div>
  );
}
