import { describe, expect, it } from 'vitest';
import { eventsForDate } from './calendar-view';
import { getDateClasses } from './classes';
import { createEvent, eventKey } from './events';
import { countEventsInMonth, occursOn, repeatLabel } from './recurrence';
import type { CalendarEvent, EventRepeat } from './types';

function event(date: string, repeat?: EventRepeat): CalendarEvent {
  return {
    id: `${date}-${repeat?.frequency ?? 'once'}`,
    title: 'Lecture',
    date,
    time: '09:00',
    course: 'Biology',
    ...(repeat ? { repeat } : {}),
  };
}

describe('occursOn', () => {
  it('keeps a one-time event on its own date only', () => {
    const once = event('2026-11-02');
    expect(occursOn(once, '2026-11-02')).toBe(true);
    expect(occursOn(once, '2026-11-09')).toBe(false);
  });

  it('never occurs before its first date or after its end date', () => {
    const weekly = event('2026-11-02', {
      frequency: 'weekly',
      until: '2026-11-16',
    });
    expect(occursOn(weekly, '2026-10-26')).toBe(false);
    expect(occursOn(weekly, '2026-11-16')).toBe(true);
    expect(occursOn(weekly, '2026-11-23')).toBe(false);
  });

  it('repeats daily, weekly, and every two weeks', () => {
    expect(
      occursOn(event('2026-11-02', { frequency: 'daily' }), '2026-11-05'),
    ).toBe(true);
    const weekly = event('2026-11-02', { frequency: 'weekly' });
    expect(occursOn(weekly, '2026-11-09')).toBe(true);
    expect(occursOn(weekly, '2026-11-10')).toBe(false);
    // Across the autumn clock change and a year boundary.
    expect(occursOn(weekly, '2027-01-04')).toBe(true);
    const biweekly = event('2026-11-02', { frequency: 'biweekly' });
    expect(occursOn(biweekly, '2026-11-09')).toBe(false);
    expect(occursOn(biweekly, '2026-11-16')).toBe(true);
  });

  it('repeats monthly, using the last day of shorter months', () => {
    const monthly = event('2026-01-31', { frequency: 'monthly' });
    expect(occursOn(monthly, '2026-02-28')).toBe(true);
    expect(occursOn(monthly, '2026-03-31')).toBe(true);
    expect(occursOn(monthly, '2026-04-30')).toBe(true);
    expect(occursOn(monthly, '2026-03-30')).toBe(false);
    expect(
      occursOn(event('2026-01-15', { frequency: 'monthly' }), '2026-02-15'),
    ).toBe(true);
  });

  it('repeats yearly, including a leap day', () => {
    const yearly = event('2024-02-29', { frequency: 'yearly' });
    expect(occursOn(yearly, '2025-02-28')).toBe(true);
    expect(occursOn(yearly, '2028-02-29')).toBe(true);
    expect(occursOn(yearly, '2028-02-28')).toBe(false);
    expect(occursOn(yearly, '2025-03-29')).toBe(false);
  });
});

describe('repeating events in calendar views', () => {
  const weekly = event('2026-11-02', { frequency: 'weekly' });
  const once = event('2026-11-09');

  it('lists every event on a day, including two at the same time', () => {
    expect(eventsForDate([weekly, once], '2026-11-09')).toEqual([weekly, once]);
    expect(eventsForDate([weekly, once], '2026-11-10')).toEqual([]);
  });

  it('marks class dots and counts occurrences across the month', () => {
    expect(getDateClasses([weekly], '2026-11-16', [])).toHaveLength(1);
    // Nov 2026 has five Mondays, plus the one-time event.
    expect(countEventsInMonth([weekly, once], 2026, 10)).toBe(6);
    expect(countEventsInMonth([weekly, once], 2026, 9)).toBe(0);
  });

  it('describes the repeat rule', () => {
    expect(repeatLabel(once)).toBeNull();
    expect(repeatLabel(weekly)).toBe('Every week');
    expect(
      repeatLabel(
        event('2026-11-02', { frequency: 'monthly', until: '2026-12-14' }),
      ),
    ).toMatch(/^Every month until .*2026$/);
  });
});

describe('event details and repeat validation', () => {
  const base = { title: 'Lecture', date: '2026-11-02', time: '', course: '' };

  it('leaves unused details and repeat out of the stored event', () => {
    expect(createEvent({ ...base, details: '   ', repeat: null }, 'a')).toEqual(
      { id: 'a', ...base },
    );
  });

  it('keeps trimmed details and a valid repeat rule', () => {
    expect(
      createEvent(
        {
          ...base,
          details: '  Room 204\nBring notes  ',
          repeat: { frequency: 'weekly', until: '2026-12-14', extra: true },
        },
        'a',
      ),
    ).toEqual({
      id: 'a',
      ...base,
      details: 'Room 204\nBring notes',
      repeat: { frequency: 'weekly', until: '2026-12-14' },
    });
    expect(
      createEvent({ ...base, repeat: { frequency: 'daily', until: '' } }, 'a')
        .repeat,
    ).toEqual({ frequency: 'daily' });
  });

  it('rejects bad details and repeat rules', () => {
    for (const patch of [
      { details: 'x'.repeat(2001) },
      { details: 7 },
      { repeat: 'weekly' },
      { repeat: { frequency: 'hourly' } },
      { repeat: { frequency: 'weekly', until: 'soon' } },
      { repeat: { frequency: 'weekly', until: '2026-11-01' } },
    ]) {
      expect(() => createEvent({ ...base, ...patch })).toThrow();
    }
  });

  it('treats a repeating event as different from a one-time copy', () => {
    const once = createEvent(base, 'a');
    const weekly = createEvent(
      { ...base, repeat: { frequency: 'weekly' } },
      'b',
    );
    expect(eventKey(once)).not.toBe(eventKey(weekly));
    expect(eventKey(createEvent({ ...base, details: 'Notes' }, 'c'))).toBe(
      eventKey(once),
    );
  });
});
