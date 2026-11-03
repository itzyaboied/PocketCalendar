import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  fromIsoDate,
  getCalendarDays,
  startOfMonth,
  toIsoDate,
  validDate,
} from './dates';

describe('local calendar dates', () => {
  it('validates leap days, real month lengths, format, and supported years', () => {
    expect(validDate('2028-02-29')).toBe(true);
    expect(validDate('1900-01-01')).toBe(true);
    expect(validDate('2200-12-31')).toBe(true);
    for (const invalid of [
      '2026-02-29',
      '2026-04-31',
      '2026-00-10',
      '2026-13-01',
      '2026-1-01',
      '1899-12-31',
      '2201-01-01',
      null,
      20260101,
      {},
    ]) {
      expect(validDate(invalid)).toBe(false);
    }
  });

  it('round-trips civil dates at local noon without UTC conversion', () => {
    const date = fromIsoDate('2026-11-01');
    expect(date.getHours()).toBe(12);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(10);
    expect(date.getDate()).toBe(1);
    expect(toIsoDate(date)).toBe('2026-11-01');
  });

  it('adds days across month and year boundaries without mutating the input', () => {
    const original = fromIsoDate('2026-12-31');
    expect(toIsoDate(addDays(original, 1))).toBe('2027-01-01');
    expect(toIsoDate(addDays(original, -31))).toBe('2026-11-30');
    expect(toIsoDate(original)).toBe('2026-12-31');
  });

  it('navigates months without overflowing month-end dates', () => {
    const original = fromIsoDate('2026-01-31');
    expect(toIsoDate(addMonths(original, 1))).toBe('2026-02-01');
    expect(toIsoDate(addMonths(original, -1))).toBe('2025-12-01');
    expect(toIsoDate(startOfMonth(original))).toBe('2026-01-01');
    expect(toIsoDate(original)).toBe('2026-01-31');
  });

  it('always includes six full Sunday-first weeks, including a six-row month', () => {
    const days = getCalendarDays(fromIsoDate('2026-08-17'));
    expect(days).toHaveLength(42);
    expect(days[0]?.getDay()).toBe(0);
    expect(days.map(toIsoDate)).toEqual(
      Array.from({ length: 42 }, (_, index) =>
        toIsoDate(addDays(fromIsoDate('2026-07-26'), index)),
      ),
    );
    expect(days.map(toIsoDate)).toContain('2026-08-31');
  });
});
