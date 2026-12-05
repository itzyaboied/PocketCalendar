import { useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { getDateClasses } from '../../domain/classes';
import {
  addDays,
  getCalendarDays,
  toIsoDate,
  validDate,
} from '../../domain/dates';
import { countEventsInMonth } from '../../domain/recurrence';
import type { CalendarEvent, ClassDefinition } from '../../domain/types';
import { MonthClassMarkers } from './MonthClassMarkers';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });

interface CalendarGridProps {
  month: Date;
  headingId: string;
  selected: string;
  today: string;
  events: readonly CalendarEvent[];
  classes: readonly ClassDefinition[];
  disabled: boolean;
  onSelect: (date: string) => void;
}

function moveByMonth(date: Date, offset: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + offset, 1, 12);
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
  ).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

export function CalendarGrid({
  month,
  headingId,
  selected,
  today,
  events,
  classes,
  disabled,
  onSelect,
}: CalendarGridProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const days = getCalendarDays(month);
  const visibleDates = new Set(days.map(toIsoDate));
  const eventCount = countEventsInMonth(
    events,
    month.getFullYear(),
    month.getMonth(),
  );
  const tabStop = visibleDates.has(selected) ? selected : toIsoDate(month);

  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    buttons.current.get(pendingFocus.current)?.focus();
    pendingFocus.current = null;
  }, [selected, month]);

  function navigateDay(event: KeyboardEvent<HTMLButtonElement>, day: Date) {
    let next: Date;

    switch (event.key) {
      case 'ArrowLeft':
        next = addDays(day, -1);
        break;
      case 'ArrowRight':
        next = addDays(day, 1);
        break;
      case 'ArrowUp':
        next = addDays(day, -7);
        break;
      case 'ArrowDown':
        next = addDays(day, 7);
        break;
      case 'Home':
        next = addDays(day, -day.getDay());
        break;
      case 'End':
        next = addDays(day, 6 - day.getDay());
        break;
      case 'PageUp':
        next = moveByMonth(day, event.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        next = moveByMonth(day, event.shiftKey ? 12 : 1);
        break;
      default:
        return;
    }

    event.preventDefault();
    const key = toIsoDate(next);
    if (!validDate(key) || disabled) return;
    pendingFocus.current = key;
    onSelect(key);
  }

  return (
    <div className="calendar-month">
      <div className="weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-days" role="group" aria-labelledby={headingId}>
        {days.map((day) => {
          const key = toIsoDate(day);
          const dateClasses = getDateClasses(events, key, classes);
          const className = [
            day.getMonth() !== month.getMonth() && 'outside',
            key === today && 'today',
            key === selected && 'chosen',
            dateClasses.length > 0 && 'dot',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={key}
              ref={(button) => {
                if (button) buttons.current.set(key, button);
                else buttons.current.delete(key);
              }}
              type="button"
              className={className}
              data-date={key}
              aria-label={dayFormatter.format(day)}
              aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined}
              aria-description={
                dateClasses.length > 0
                  ? `${dateClasses.length} ${dateClasses.length === 1 ? 'class' : 'classes'}: ${dateClasses.map((course) => course.name || 'Unassigned').join(', ')}`
                  : undefined
              }
              tabIndex={key === tabStop ? 0 : -1}
              disabled={disabled || !validDate(key)}
              onClick={() => onSelect(key)}
              onKeyDown={(event) => navigateDay(event, day)}
            >
              {day.getDate()}
              <MonthClassMarkers classes={dateClasses} />
            </button>
          );
        })}
      </div>
      <p className="calendar-note">
        <span>
          {eventCount
            ? `${eventCount} event${eventCount === 1 ? '' : 's'} this month · Colors mark classes`
            : 'No events this month'}
        </span>
      </p>
    </div>
  );
}
