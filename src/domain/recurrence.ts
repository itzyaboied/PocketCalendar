import { fromIsoDate } from './dates';
import type { CalendarEvent, EventDraft, RepeatFrequency } from './types';

/** `short` fits the narrow form control; `label` reads well in a sentence. */
export const REPEAT_OPTIONS: readonly {
  value: RepeatFrequency;
  short: string;
  label: string;
}[] = [
  { value: 'daily', short: 'Daily', label: 'Every day' },
  { value: 'weekly', short: 'Weekly', label: 'Every week' },
  { value: 'biweekly', short: 'Every 2 weeks', label: 'Every 2 weeks' },
  { value: 'monthly', short: 'Monthly', label: 'Every month' },
  { value: 'yearly', short: 'Yearly', label: 'Every year' },
];

const untilFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

export function isRepeatFrequency(value: unknown): value is RepeatFrequency {
  return REPEAT_OPTIONS.some((option) => option.value === value);
}

function parts(date: string): [number, number, number] {
  return [
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)),
    Number(date.slice(8, 10)),
  ];
}

/** Whole days since the epoch, free of time zones and daylight saving. */
function dayNumber(date: string): number {
  const [year, month, day] = parts(date);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Whether an event falls on a date. A repeating event is stored once, on its
 * first date, and is shown on every later date its rule reaches. Monthly and
 * yearly repeats on a day a month lacks (the 31st, Feb 29) use its last day.
 */
export function occursOn(
  event: Pick<EventDraft, 'date' | 'repeat'>,
  date: string,
): boolean {
  if (date === event.date) return true;
  const repeat = event.repeat;
  if (!repeat || date < event.date) return false;
  if (repeat.until !== undefined && date > repeat.until) return false;

  const [, startMonth, startDay] = parts(event.date);
  const [year, month, day] = parts(date);
  switch (repeat.frequency) {
    case 'daily':
      return true;
    case 'weekly':
      return (dayNumber(date) - dayNumber(event.date)) % 7 === 0;
    case 'biweekly':
      return (dayNumber(date) - dayNumber(event.date)) % 14 === 0;
    case 'monthly':
      return day === Math.min(startDay, daysInMonth(year, month));
    case 'yearly':
      return (
        month === startMonth &&
        day === Math.min(startDay, daysInMonth(year, month))
      );
  }
}

/** Counts every occurrence in a month, so repeats add to the month's total. */
export function countEventsInMonth(
  events: readonly CalendarEvent[],
  year: number,
  monthIndex: number,
): number {
  const prefix = `${String(year).padStart(4, '0')}-${String(monthIndex + 1).padStart(2, '0')}`;
  const repeating = events.filter((event) => event.repeat);
  let count = events.filter(
    (event) => !event.repeat && event.date.startsWith(prefix),
  ).length;
  if (repeating.length === 0) return count;
  const days = daysInMonth(year, monthIndex + 1);
  for (let day = 1; day <= days; day += 1) {
    const date = `${prefix}-${String(day).padStart(2, '0')}`;
    count += repeating.filter((event) => occursOn(event, date)).length;
  }
  return count;
}

/** "Every week until Dec 12, 2026", or null for a one-time event. */
export function repeatLabel(event: Pick<EventDraft, 'repeat'>): string | null {
  const repeat = event.repeat;
  if (!repeat) return null;
  const label =
    REPEAT_OPTIONS.find((option) => option.value === repeat.frequency)?.label ??
    'Repeats';
  return repeat.until
    ? `${label} until ${untilFormatter.format(fromIsoDate(repeat.until))}`
    : label;
}
