import { describe, expect, it } from 'vitest';
import { parseBackup, serializeBackup } from './backup';
import { createEvent, mergeEvents } from './events';

const event = createEvent(
  { title: 'Exam', date: '2026-10-28', time: '09:00', course: 'Biology' },
  'original-id',
);

describe('version 1 backup compatibility', () => {
  it('serializes the existing portable format and restores new identifiers', () => {
    const text = serializeBackup([event]);
    expect(JSON.parse(text)).toEqual({ version: 1, events: [event] });
    const restored = parseBackup(text);
    expect(restored[0]).toMatchObject({
      title: event.title,
      date: event.date,
      time: event.time,
      course: event.course,
    });
    expect(restored[0]?.id).not.toBe(event.id);
    expect(mergeEvents([event], restored)).toEqual({
      events: [event],
      added: 0,
      skipped: 1,
    });
  });

  it('accepts empty backups and optional fields from legacy backups', () => {
    expect(parseBackup('{"version":1,"events":[]}')).toEqual([]);
    expect(
      parseBackup(
        '{"version":1,"events":[{"title":"Exam","date":"2026-10-28"}]}',
      )[0],
    ).toMatchObject({ time: '', course: '' });
  });

  it('rejects invalid JSON, unknown versions, invalid structure, and invalid events', () => {
    for (const text of [
      '{',
      'null',
      '[]',
      '{}',
      '{"version":2,"events":[]}',
      '{"version":1,"events":{}}',
      '{"version":1,"events":[{"title":"Broken","date":"2026-02-30"}]}',
    ]) {
      expect(() => parseBackup(text)).toThrow();
    }
  });

  it('enforces the existing 20,000-event restore limit', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          version: 1,
          events: Array.from({ length: 20_001 }, () => event),
        }),
      ),
    ).toThrow('Unrecognized backup');
  });
});
