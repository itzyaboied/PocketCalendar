import { createEvent } from './events';
import { parseStoredClasses } from './classes';
import type { BackupData, CalendarEvent, ClassDefinition } from './types';

export function parseBackup(text: string): CalendarEvent[] {
  return parseCalendarBackup(text).events;
}

/** Optional class metadata extends version 1 without invalidating old backups. */
export function parseCalendarBackup(text: string): {
  events: CalendarEvent[];
  classes?: ClassDefinition[];
} {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch {
    throw new Error('The backup is not valid JSON.');
  }

  if (
    typeof value !== 'object' ||
    value === null ||
    !('version' in value) ||
    value.version !== 1 ||
    !('events' in value) ||
    !Array.isArray(value.events) ||
    value.events.length > 20_000
  ) {
    throw new Error(
      'Unrecognized backup. Choose a version 1 Pocket Calendar backup.',
    );
  }

  // Restored IDs are new: identity for merging is date/time/title/course, not UUID.
  const events = value.events.map((event: unknown) => createEvent(event));
  return 'classes' in value
    ? { events, classes: parseStoredClasses(value.classes) }
    : { events };
}

export function serializeBackup(
  events: readonly CalendarEvent[],
  classes: readonly ClassDefinition[] = [],
): string {
  const backup: BackupData = {
    version: 1,
    events: [...events],
    ...(classes.length ? { classes: parseStoredClasses(classes) } : {}),
  };
  return JSON.stringify(backup, null, 2);
}
