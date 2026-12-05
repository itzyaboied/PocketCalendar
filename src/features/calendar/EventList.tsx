import { repeatLabel } from '../../domain/recurrence';
import type { CalendarEvent } from '../../domain/types';

interface EventListProps {
  events: readonly CalendarEvent[];
  isSaving: boolean;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (event: CalendarEvent) => void;
}

export function EventList({
  events,
  isSaving,
  onEdit,
  onDelete,
}: EventListProps) {
  return (
    <div className="day-events" aria-label="Events for selected date">
      {events.length === 0 ? (
        <p className="empty">
          <strong>No events for this day.</strong>
          Add an event below, or import dates from a syllabus.
        </p>
      ) : (
        events.map((event) => (
          <article className="event" key={event.id}>
            <strong>{event.title}</strong>
            <small>
              {[event.time || 'All day', event.course, repeatLabel(event)]
                .filter(Boolean)
                .join(' · ')}
            </small>
            {event.details && <p className="event-details">{event.details}</p>}
            <div className="event-actions">
              <button
                type="button"
                aria-label={`Edit ${event.title}`}
                disabled={isSaving}
                onClick={() => onEdit(event)}
              >
                Edit
              </button>
              <button
                type="button"
                aria-label={`Delete ${event.title}`}
                disabled={isSaving}
                onClick={() => onDelete(event)}
              >
                Delete
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}
