import { useId } from 'react';
import { eventsForDate, getWeekDays } from '../../domain/calendar-view';
import { toIsoDate, validDate } from '../../domain/dates';
import type { CalendarEvent } from '../../domain/types';

const fullDayFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'full',
});
const weekDayFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});
const timeFormatter = new Intl.DateTimeFormat(undefined, {
  timeStyle: 'short',
  // Stored times are wall-clock labels, not instants to normalize across DST.
  timeZone: 'UTC',
});

interface AgendaViewProps {
  mode: 'day' | 'week';
  date: Date;
  selected: string;
  today: string;
  events: readonly CalendarEvent[];
  disabled: boolean;
  onSelect: (date: string) => void;
  onEdit: (event: CalendarEvent) => void;
}

interface AgendaEventsProps {
  events: readonly CalendarEvent[];
  disabled: boolean;
  onEdit: (event: CalendarEvent) => void;
}

function AgendaEvents({ events, disabled, onEdit }: AgendaEventsProps) {
  return (
    <ul className="agenda-events">
      {events.map((event) => (
        <li className="agenda-event" data-event-id={event.id} key={event.id}>
          <div className="agenda-event-time">
            {event.time ? (
              <time dateTime={`${event.date}T${event.time}`}>
                {timeFormatter.format(new Date(`1970-01-01T${event.time}:00Z`))}
              </time>
            ) : (
              'All day'
            )}
          </div>
          <div className="agenda-event-details">
            <strong>{event.title}</strong>
            {event.course && <span>{event.course}</span>}
          </div>
          <button
            className="agenda-edit"
            type="button"
            aria-label={`Edit ${event.title}`}
            disabled={disabled}
            onClick={() => onEdit(event)}
          >
            Edit
          </button>
        </li>
      ))}
    </ul>
  );
}

export function AgendaView({
  mode,
  date,
  selected,
  today,
  events,
  disabled,
  onSelect,
  onEdit,
}: AgendaViewProps) {
  const id = useId();
  const days = mode === 'week' ? getWeekDays(date) : [date];

  return (
    <div
      className={`agenda-view agenda-view-${mode}`}
      role="group"
      aria-label={mode === 'week' ? 'Week agenda' : 'Day agenda'}
    >
      {days.map((day) => {
        const iso = toIsoDate(day);
        const dayEvents = eventsForDate(events, iso);
        const allDay = dayEvents.filter((event) => !event.time);
        const timed = dayEvents.filter((event) => event.time);
        const label = fullDayFormatter.format(day);
        const headingId = `${id}-${iso}`;

        return (
          <section
            className={`agenda-day${iso === selected ? ' agenda-day-selected' : ''}`}
            data-date={iso}
            key={iso}
            aria-label={mode === 'day' ? label : undefined}
            aria-labelledby={mode === 'week' ? headingId : undefined}
          >
            {mode === 'week' && (
              <h3 className="agenda-day-heading" id={headingId}>
                <button
                  type="button"
                  aria-label={label}
                  aria-pressed={iso === selected}
                  aria-current={iso === today ? 'date' : undefined}
                  disabled={disabled || !validDate(iso)}
                  onClick={() => onSelect(iso)}
                >
                  <span>{weekDayFormatter.format(day)}</span>
                  <span className="agenda-day-meta">
                    {iso === today ? 'Today · ' : ''}
                    {dayEvents.length}{' '}
                    {dayEvents.length === 1 ? 'event' : 'events'}
                  </span>
                </button>
              </h3>
            )}
            {dayEvents.length === 0 ? (
              <p className="agenda-empty">
                {mode === 'day' ? (
                  <>
                    <strong>No events for this day.</strong>
                    Add an event in the day editor, or choose another date.
                  </>
                ) : (
                  'No events'
                )}
              </p>
            ) : mode === 'week' ? (
              <AgendaEvents
                events={dayEvents}
                disabled={disabled}
                onEdit={onEdit}
              />
            ) : (
              <>
                {allDay.length > 0 && (
                  <section
                    className="agenda-time-group"
                    aria-labelledby={`${id}-all-day`}
                  >
                    <h3 id={`${id}-all-day`}>All day</h3>
                    <AgendaEvents
                      events={allDay}
                      disabled={disabled}
                      onEdit={onEdit}
                    />
                  </section>
                )}
                {timed.length > 0 && (
                  <section
                    className="agenda-time-group"
                    aria-labelledby={`${id}-schedule`}
                  >
                    <h3 id={`${id}-schedule`}>Schedule</h3>
                    <AgendaEvents
                      events={timed}
                      disabled={disabled}
                      onEdit={onEdit}
                    />
                  </section>
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
