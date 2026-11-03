import { describe, expect, it } from 'vitest';
import {
  createEvent,
  eventKey,
  mergeEvents,
  parseStoredEvents,
} from './events';

const draft = {
  title: 'Midterm',
  date: '2026-10-28',
  time: '',
  course: 'Biology 101',
};

describe('event validation and persistence compatibility', () => {
  it('normalizes titles, fills optional fields, and retains explicit edit identifiers', () => {
    expect(
      createEvent({ title: '  Exam  ', date: draft.date }, 'existing-id'),
    ).toEqual({
      id: 'existing-id',
      title: 'Exam',
      date: draft.date,
      time: '',
      course: '',
    });
    expect(createEvent(draft).id).toMatch(/^[\da-f-]{36}$/i);
    expect(
      createEvent({ ...draft, course: 'x'.repeat(100) }).course,
    ).toHaveLength(80);
  });

  it('rejects malformed unknown data, impossible dates, blank titles, and invalid times', () => {
    for (const value of [
      null,
      [],
      'event',
      {},
      { ...draft, date: '2026-02-30' },
      { ...draft, title: ' ' },
      { ...draft, title: 'x'.repeat(181) },
      { ...draft, time: '24:00' },
      { ...draft, time: '9:30' },
      { ...draft, time: 900 },
    ]) {
      expect(() => createEvent(value)).toThrow();
    }
    expect(createEvent({ ...draft, time: '23:59' }).time).toBe('23:59');
  });

  it('reads the existing storage array without changing valid event identifiers', () => {
    expect(parseStoredEvents(undefined)).toEqual([]);
    const stored = parseStoredEvents([
      { ...draft, id: 'old-id' },
      { ...draft, title: 'Legacy' },
    ]);
    expect(stored[0]?.id).toBe('old-id');
    expect(stored[1]?.id).toMatch(/^[\da-f-]{36}$/i);
  });

  it('reports corrupt storage instead of silently deleting or partially loading it', () => {
    expect(() => parseStoredEvents({ events: [] })).toThrow();
    expect(() => parseStoredEvents(null)).toThrow();
    expect(() => parseStoredEvents([{ ...draft, id: 42 }])).toThrow();
    expect(() =>
      parseStoredEvents([{ ...draft, id: 'valid' }, { title: 'broken' }]),
    ).toThrow();
  });

  it('rejects duplicate stored identifiers while preserving intentional duplicate event content', () => {
    expect(() =>
      parseStoredEvents([
        { ...draft, id: 'shared-id' },
        { ...draft, title: 'A different event', id: 'shared-id' },
      ]),
    ).toThrow('duplicate identifiers');

    expect(
      parseStoredEvents([
        { ...draft, id: 'first-id' },
        { ...draft, id: 'second-id' },
      ]).map((event) => event.id),
    ).toEqual(['first-id', 'second-id']);
  });
});

describe('event merging', () => {
  it('uses trimmed case-insensitive titles and classes while retaining date and time', () => {
    const first = createEvent(draft, 'first');
    expect(
      eventKey(
        createEvent(
          { ...draft, title: ' MIDTERM ', course: 'biology 101 ' },
          'second',
        ),
      ),
    ).toBe(eventKey(first));
    expect(
      eventKey(createEvent({ ...draft, time: '09:00' }, 'timed')),
    ).not.toBe(eventKey(first));
    expect(
      eventKey(createEvent({ ...draft, date: '2026-10-29' }, 'later')),
    ).not.toBe(eventKey(first));
  });

  it('skips existing and incoming duplicates without mutating either input', () => {
    const first = createEvent(draft, 'first');
    const fresh = createEvent({ ...draft, title: 'Final' }, 'fresh');
    const existing = [first];
    const incoming = [
      createEvent({ ...draft, title: 'MIDTERM' }),
      fresh,
      { ...fresh, id: 'repeat' },
    ];
    expect(mergeEvents(existing, incoming)).toEqual({
      events: [first, fresh],
      added: 1,
      skipped: 2,
    });
    expect(existing).toEqual([first]);
    expect(incoming).toHaveLength(3);
  });

  it('preserves manually created duplicates already present in storage', () => {
    const first = createEvent(draft, 'first');
    const duplicate = createEvent(draft, 'second');
    expect(mergeEvents([first, duplicate], [])).toEqual({
      events: [first, duplicate],
      added: 0,
      skipped: 0,
    });
  });
});
