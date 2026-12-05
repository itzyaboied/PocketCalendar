import { addDays } from './dates';
import { occursOn } from './recurrence';
import type { CalendarEvent } from './types';

export type CalendarMode = 'day' | 'week' | 'month' | 'year';

const dayFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const rangeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
const monthFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'long',
  year: 'numeric',
});
const yearFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
});

function atNoon(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

/** Week views follow the same Sunday-first convention as the month grid. */
export function getWeekDays(date: Date): Date[] {
  const current = atNoon(date);
  const start = addDays(current, -current.getDay());
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** Preserve the day where possible, clamping month/year moves to real dates. */
export function moveCalendarDate(
  date: Date,
  mode: CalendarMode,
  offset: number,
): Date {
  const current = atNoon(date);
  if (mode === 'day' || mode === 'week') {
    return addDays(current, offset * (mode === 'week' ? 7 : 1));
  }

  const target = new Date(
    current.getFullYear() + (mode === 'year' ? offset : 0),
    current.getMonth() + (mode === 'month' ? offset : 0),
    1,
    12,
  );
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0,
    12,
  ).getDate();
  target.setDate(Math.min(current.getDate(), lastDay));
  return target;
}

export function formatCalendarPeriod(date: Date, mode: CalendarMode): string {
  switch (mode) {
    case 'day':
      return dayFormatter.format(date);
    case 'week': {
      const start = addDays(atNoon(date), -date.getDay());
      return rangeFormatter.formatRange(start, addDays(start, 6));
    }
    case 'month':
      return monthFormatter.format(date);
    case 'year':
      return yearFormatter.format(date);
  }
}

/** Empty times sort first so all-day items precede the timed agenda. */
export function eventsForDate(
  events: readonly CalendarEvent[],
  date: string,
): CalendarEvent[] {
  return events
    .filter((event) => occursOn(event, date))
    .sort(
      (left, right) =>
        left.time.localeCompare(right.time) ||
        left.title.localeCompare(right.title),
    );
}
