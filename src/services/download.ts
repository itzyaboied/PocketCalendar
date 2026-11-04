import { serializeBackup } from '../domain/backup';
import { toIsoDate } from '../domain/dates';
import type { CalendarEvent, ClassDefinition } from '../domain/types';

export function downloadBackup(
  events: readonly CalendarEvent[],
  classes: readonly ClassDefinition[] = [],
): void {
  const blob = new Blob([serializeBackup(events, classes)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `pocket-calendar-${toIsoDate(new Date())}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Keep the URL alive long enough for Chrome to start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
