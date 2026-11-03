import { useId, useState } from 'react';
import type { CalendarMode } from '../../domain/calendar-view';
import { fromIsoDate, startOfMonth, toIsoDate } from '../../domain/dates';
import type { CalendarEvent, EventDraft } from '../../domain/types';
import { CalendarGrid } from './CalendarGrid';
import { CalendarToolbar } from './CalendarToolbar';
import { AgendaView } from './AgendaView';
import { DayEditor } from './DayEditor';
import { YearView } from './YearView';

interface CalendarViewProps {
  events: readonly CalendarEvent[];
  isSaving: boolean;
  todayRequest: number;
  editorResetRequest: number;
  onSave: (draft: EventDraft, id?: string) => Promise<void>;
  onDelete: (event: CalendarEvent) => Promise<void>;
}

type CalendarWorkspaceProps = Omit<CalendarViewProps, 'todayRequest'> & {
  mode: CalendarMode;
  onModeChange: (mode: CalendarMode) => void;
};

/** Remounting the workspace makes Today an explicit reset of navigation and drafts. */
export function CalendarView({ todayRequest, ...props }: CalendarViewProps) {
  const [mode, setMode] = useState<CalendarMode>('month');
  return (
    <CalendarWorkspace
      key={todayRequest}
      {...props}
      mode={mode}
      onModeChange={setMode}
    />
  );
}

function CalendarWorkspace({
  events,
  isSaving,
  editorResetRequest,
  onSave,
  onDelete,
  mode,
  onModeChange,
}: CalendarWorkspaceProps) {
  const headingId = useId();
  const [today] = useState(() => toIsoDate(new Date()));
  const [selected, setSelected] = useState(today);
  const [date, setDate] = useState(() => fromIsoDate(today));
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [editRequest, setEditRequest] = useState<{
    event: CalendarEvent;
    resetVersion: number;
  } | null>(null);
  const dayEvents = events
    .filter((event) => event.date === selected)
    .sort((left, right) => left.time.localeCompare(right.time));

  function selectDate(date: string) {
    setSelected(date);
    setDate(fromIsoDate(date));
    setEditRequest(null);
    setSelectionVersion((current) => current + 1);
  }

  function editEvent(event: CalendarEvent) {
    setSelected(event.date);
    setDate(fromIsoDate(event.date));
    setEditRequest({ event, resetVersion: editorResetRequest });
    setSelectionVersion((current) => current + 1);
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
    selectDate(draft.date);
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
      />
    </div>
  );
}
