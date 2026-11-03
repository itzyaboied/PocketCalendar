import { describe, expect, it } from 'vitest';
import { eventsForDate, getWeekDays, moveCalendarDate } from './calendar-view';
import { fromIsoDate, toIsoDate, validDate } from './dates';
import type { CalendarEvent } from './types';

describe('calendar view navigation', () => {
  it('returns a complete Sunday-first week across a year boundary at noon', () => {
    const original = fromIsoDate('2027-01-01');
    const days = getWeekDays(original);
    expect(days.map(toIsoDate)).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(days.every((day) => day.getHours() === 12)).toBe(true);
    expect(toIsoDate(original)).toBe('2027-01-01');
  });

  it('moves days and weeks across daylight-saving dates using civil days', () => {
    const original = fromIsoDate('2026-10-31');
    const nextDay = moveCalendarDate(original, 'day', 1);
    const nextWeek = moveCalendarDate(original, 'week', 1);
    expect(toIsoDate(nextDay)).toBe('2026-11-01');
    expect(toIsoDate(nextWeek)).toBe('2026-11-07');
    expect(toIsoDate(moveCalendarDate(nextWeek, 'week', -1))).toBe(
      '2026-10-31',
    );
    expect(nextDay.getHours()).toBe(12);
    expect(nextWeek.getHours()).toBe(12);
    expect(toIsoDate(original)).toBe('2026-10-31');
  });

  it('clamps month-end and leap-day navigation without overflowing', () => {
    expect(
      toIsoDate(moveCalendarDate(fromIsoDate('2026-01-31'), 'month', 1)),
    ).toBe('2026-02-28');
    expect(
      toIsoDate(moveCalendarDate(fromIsoDate('2028-03-31'), 'month', -1)),
    ).toBe('2028-02-29');
    expect(
      toIsoDate(moveCalendarDate(fromIsoDate('2028-02-29'), 'year', 1)),
    ).toBe('2029-02-28');
    expect(
      toIsoDate(moveCalendarDate(fromIsoDate('2028-02-29'), 'year', -4)),
    ).toBe('2024-02-29');
  });

  it('leaves supported-range validation to the navigation boundary', () => {
    expect(
      validDate(
        toIsoDate(moveCalendarDate(fromIsoDate('1900-01-01'), 'day', -1)),
      ),
    ).toBe(false);
    expect(
      validDate(
        toIsoDate(moveCalendarDate(fromIsoDate('2200-12-31'), 'year', 1)),
      ),
    ).toBe(false);
  });
});

describe('calendar agenda ordering', () => {
  it('filters dates and orders all-day events before ascending time and title', () => {
    const createEvent = (
      id: string,
      title: string,
      time: string,
      date = '2026-11-03',
    ): CalendarEvent => ({ id, title, time, date, course: '' });
    const events = [
      createEvent('afternoon', 'Lab', '14:00'),
      createEvent('all-z', 'Workshop', ''),
      createEvent('morning-z', 'Zoology', '09:00'),
      createEvent('other-day', 'Tomorrow', '', '2026-11-04'),
      createEvent('all-a', 'Assignment', ''),
      createEvent('morning-a', 'Algebra', '09:00'),
    ];
    const original = [...events];
    expect(
      eventsForDate(events, '2026-11-03').map((event) => event.id),
    ).toEqual(['all-a', 'all-z', 'morning-a', 'morning-z', 'afternoon']);
    expect(events).toEqual(original);
    expect(eventsForDate(events, '2026-11-05')).toEqual([]);
  });
});
