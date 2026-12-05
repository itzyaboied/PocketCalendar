import { useEffect, useId, useState } from 'react';
import { fromIsoDate } from '../../domain/dates';
import type { EventDraftSession } from '../../domain/popup-session';
import type { CalendarEvent, EventDraft } from '../../domain/types';
import { errorMessage } from '../../services/errors';
import { clearEventDraft, saveEventDraft } from '../../services/popup-session';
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
  /** The unsaved form from before the popup closed, for this day only. */
  restoredDraft?: EventDraftSession | null;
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
  restoredDraft = null,
}: DayEditorProps) {
  const headingId = useId();
  const sheetId = useId();
  // A draft that edited an event is only usable while that event still exists.
  const [restored] = useState(() => {
    if (!restoredDraft) return null;
    const event = restoredDraft.eventId
      ? events.find((item) => item.id === restoredDraft.eventId)
      : null;
    if (event === undefined) return null;
    return { event, draft: restoredDraft.draft };
  });
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(
    restored ? restored.event : initialEditingEvent,
  );
  const [formSession, setFormSession] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  // A fresh editor replaces any earlier draft, so it must not come back later.
  useEffect(() => {
    if (!restored) clearEventDraft();
  }, [restored]);

  function resetForm() {
    clearEventDraft();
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
    clearEventDraft();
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
          <span>{sheetLabel}</span>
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
              {...(restored && formSession === 0
                ? { initialDraft: restored.draft }
                : {})}
              onDraftChange={(draft) =>
                saveEventDraft({
                  selectedDate,
                  eventId: editingEvent?.id ?? null,
                  draft,
                })
              }
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
