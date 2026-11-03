import { createEvent } from './events';
import type { BackupData, CalendarEvent } from './types';

export function parseBackup(text: string): CalendarEvent[] {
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
  return value.events.map((event: unknown) => createEvent(event));
}

export function serializeBackup(events: readonly CalendarEvent[]): string {
  const backup: BackupData = { version: 1, events: [...events] };
  return JSON.stringify(backup, null, 2);
}
