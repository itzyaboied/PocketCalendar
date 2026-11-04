import { describe, expect, it } from 'vitest';
import {
  classColorForName,
  defaultClassColor,
  getDateClasses,
  groupClasses,
  mergeClasses,
  normalizeClassName,
  parseStoredClasses,
  upsertClass,
  validateClassDefinition,
} from './classes';
import type { CalendarEvent, ClassDefinition } from './types';

const biology = { name: 'Biology 101', color: '#147a67' };
const exam: CalendarEvent = {
  id: 'exam',
  title: 'Exam',
  date: '2026-11-03',
  time: '09:00',
  course: biology.name,
};

describe('class metadata', () => {
  it('matches case and incidental spacing without changing stored event records', () => {
    expect(normalizeClassName('  BIOLOGY\t 101 ')).toBe('biology 101');
    expect(
      validateClassDefinition({ name: '  Biology   101 ', color: '#147A67' }),
    ).toEqual(biology);
    expect(classColorForName(' BIOLOGY  101 ', [biology])).toBe(biology.color);
    expect(defaultClassColor('biology 101')).toBe(
      defaultClassColor('Biology 101'),
    );
    expect(defaultClassColor('')).toBe('#69768d');
  });

  it('rejects missing names, invalid colors and conflicting saved identities', () => {
    expect(parseStoredClasses(undefined)).toEqual([]);
    expect(() => parseStoredClasses(null)).toThrow('invalid format');
    expect(() =>
      validateClassDefinition({ name: '  ', color: '#123456' }),
    ).toThrow('class name');
    expect(() =>
      validateClassDefinition({ name: 'A'.repeat(81), color: '#123456' }),
    ).toThrow('class name');
    expect(() =>
      validateClassDefinition({
        name: 'Physics',
        color: 'red; background:url(x)',
      }),
    ).toThrow('class color');
    expect(() =>
      parseStoredClasses([
        biology,
        { name: ' BIOLOGY   101 ', color: '#123456' },
      ]),
    ).toThrow('duplicate names');
  });

  it('updates a class color without duplicating its normalized name or mutating old metadata', () => {
    const original = [biology];
    expect(
      upsertClass(original, { name: 'BIOLOGY 101', color: '#7250AA' }),
    ).toEqual([{ name: 'Biology 101', color: '#7250aa' }]);
    expect(original).toEqual([biology]);
    expect(
      mergeClasses(original, [
        { name: 'biology 101', color: '#7250aa' },
        { name: 'History', color: '#ad5d12' },
      ]),
    ).toEqual([biology, { name: 'History', color: '#ad5d12' }]);
  });

  it('groups older events, metadata-only classes and unassigned events without altering event data', () => {
    const records = [
      { ...exam, id: 'later', date: '2026-12-01', course: ' BIOLOGY   101 ' },
      { ...exam, id: 'legacy', course: '' },
      exam,
    ];
    const original = JSON.stringify(records);
    const groups = groupClasses(records, [
      biology,
      { name: 'History', color: '#ad5d12' },
    ]);
    expect(groups.map((group) => group.key)).toEqual([
      'biology 101',
      'history',
      '',
    ]);
    expect(groups[0]?.events.map((event) => event.id)).toEqual([
      'exam',
      'later',
    ]);
    expect(groups[1]?.events).toEqual([]);
    expect(groups[2]).toMatchObject({
      name: 'Unassigned',
      color: '#69768d',
      events: [{ id: 'legacy' }],
    });
    expect(JSON.stringify(records)).toBe(original);
  });

  it('returns exactly one marker per class on that date, including distinct legacy and named Unassigned classes', () => {
    const classes: ClassDefinition[] = [
      biology,
      { name: 'History', color: '#ad5d12' },
      { name: 'Unassigned', color: '#b63f41' },
    ];
    const markers = getDateClasses(
      [
        exam,
        { ...exam, id: 'same-class', course: ' BIOLOGY 101 ' },
        { ...exam, id: 'history', course: 'History' },
        { ...exam, id: 'legacy', course: '' },
        { ...exam, id: 'named-unassigned', course: 'Unassigned' },
        { ...exam, id: 'other-day', course: 'Art', date: '2026-11-04' },
      ],
      exam.date,
      classes,
    );
    expect(markers).toEqual([
      biology,
      classes[1],
      classes[2],
      { name: '', color: '#69768d' },
    ]);
    expect(getDateClasses([], exam.date, classes)).toEqual([]);
  });
});
