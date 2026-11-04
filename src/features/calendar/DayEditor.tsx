import { useId, useState } from 'react';
import { fromIsoDate } from '../../domain/dates';
import type { CalendarEvent, EventDraft } from '../../domain/types';
import { errorMessage } from '../../services/errors';
import { EventForm } from './EventForm';
import { EventList } from './EventList';

const selectedDayFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  weekday: 'short',
});

interface DayEditorProps {
  selectedDate: string;
  events: readonly CalendarEvent[];
  initialEditingEvent?: CalendarEvent | null;
  isSaving: boolean;
  onSave: (draft: EventDraft, id?: string) => Promise<void>;
  onDelete: (event: CalendarEvent) => Promise<void>;
  panelId: string;
  /** Collapsing the create sheet gives the day's event list the full panel. */
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}

/** Editor state can reset independently from the selected calendar day. */
export function DayEditor({
  selectedDate,
  events,
  initialEditingEvent = null,
  isSaving,
  onSave,
  onDelete,
  panelId,
  createOpen,
  onCreateOpenChange,
}: DayEditorProps) {
  const headingId = useId();
  const sheetId = useId();
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(
    initialEditingEvent,
  );
  const [formSession, setFormSession] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  function resetForm() {
    setEditingEvent(null);
    setFormSession((value) => value + 1);
    setActionError(null);
  }

  async function deleteEvent(event: CalendarEvent) {
    setActionError(null);
    try {
      await onDelete(event);
      resetForm();
    } catch (error) {
      setActionError(errorMessage(error));
    }
  }

  function editEvent(event: CalendarEvent) {
    setEditingEvent(event);
    setFormSession((value) => value + 1);
    setActionError(null);
    onCreateOpenChange(true);
  }

  const sheetLabel = editingEvent ? 'Edit event' : 'Add an event';

  return (
    <aside className="day-editor" id={panelId} aria-labelledby={headingId}>
      <h2 id={headingId}>
        {selectedDayFormatter.format(fromIsoDate(selectedDate))}
      </h2>
      <EventList
        events={events}
        isSaving={isSaving}
        onEdit={editEvent}
        onDelete={(event) => void deleteEvent(event)}
      />
      {actionError && (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      )}
      <div className="create-sheet" data-open={createOpen}>
        <button
          type="button"
          className="create-sheet-tab"
          aria-controls={sheetId}
          aria-expanded={createOpen}
          aria-label={`${createOpen ? 'Hide' : 'Show'} ${sheetLabel.toLowerCase()} form`}
          title={createOpen ? 'Slide down to see more events' : sheetLabel}
          onClick={() => onCreateOpenChange(!createOpen)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="m5 8 5 5 5-5" />
          </svg>
          {!createOpen && <span>{sheetLabel}</span>}
        </button>
        <div className="create-sheet-body" id={sheetId} inert={!createOpen}>
          <div className="create-sheet-inner">
            <EventForm
              key={formSession}
              selectedDate={selectedDate}
              event={editingEvent}
              isSaving={isSaving}
              onSave={onSave}
              onCancel={resetForm}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
