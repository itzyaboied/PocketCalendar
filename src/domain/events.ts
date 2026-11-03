import { validDate } from './dates';
import type { CalendarEvent, MergeResult } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validate data at the boundary rather than trusting form, file, or storage types. */
export function createEvent(value: unknown, id?: string): CalendarEvent {
  if (!isRecord(value) || !validDate(value.date)) {
    throw new Error('Choose a valid date between 1900 and 2200.');
  }

  if (
    typeof value.title !== 'string' ||
    !value.title.trim() ||
    value.title.length > 180
  ) {
    throw new Error('Enter an event title between 1 and 180 characters.');
  }

  const time = value.time ?? '';
  if (
    typeof time !== 'string' ||
    (time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
  ) {
    throw new Error('Enter a valid event time.');
  }

  return {
    id: id || crypto.randomUUID(),
    title: value.title.trim(),
    date: value.date,
    time,
    course: typeof value.course === 'string' ? value.course.slice(0, 80) : '',
  };
}

export function parseStoredEvents(value: unknown): CalendarEvent[] {
  if (value === undefined) return [];
  if (!Array.isArray(value))
    throw new Error('Saved events have an invalid format.');

  const identifiers = new Set<string>();
  return value.map((item: unknown) => {
    if (!isRecord(item))
      throw new Error('A saved event has an invalid format.');
    if (
      item.id !== undefined &&
      item.id !== null &&
      typeof item.id !== 'string'
    ) {
      throw new Error('A saved event has an invalid identifier.');
    }
    const event = createEvent(
      item,
      typeof item.id === 'string' ? item.id : undefined,
    );
    if (identifiers.has(event.id)) {
      throw new Error('Saved events contain duplicate identifiers.');
    }
    identifiers.add(event.id);
    return event;
  });
}

export function eventKey(event: CalendarEvent): string {
  return JSON.stringify([
    event.date,
    event.time,
    event.title.toLowerCase().trim(),
    event.course.toLowerCase().trim(),
  ]);
}

/** Preserve existing events and accept only the first incoming copy of an identity. */
export function mergeEvents(
  existing: readonly CalendarEvent[],
  incoming: readonly CalendarEvent[],
): MergeResult {
  const events = [...existing];
  const seen = new Set(existing.map(eventKey));
  let added = 0;
  let skipped = 0;

  for (const event of incoming) {
    const key = eventKey(event);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    events.push(event);
    added += 1;
  }

  return { events, added, skipped };
}
