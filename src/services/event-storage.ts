import { parseStoredEvents } from '../domain/events';
import type { CalendarEvent } from '../domain/types';

export interface EventStorage {
  load: () => Promise<CalendarEvent[]>;
  save: (events: readonly CalendarEvent[]) => Promise<void>;
}

const PREVIEW_KEY = 'pocket-calendar:preview:events';

/** Production always uses the existing Chrome storage key; preview data is separate. */
export const eventStorage: EventStorage = {
  async load() {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const data = await chrome.storage.local.get('events');
      return parseStoredEvents(data.events);
    }
    if (import.meta.env.DEV) {
      const text = localStorage.getItem(PREVIEW_KEY);
      return parseStoredEvents(text === null ? undefined : JSON.parse(text));
    }
    throw new Error(
      'Chrome storage is unavailable. Open Pocket Calendar from the extension toolbar.',
    );
  },
  async save(events) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ events: [...events] });
      return;
    }
    if (import.meta.env.DEV) {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify(events));
      return;
    }
    throw new Error(
      'Chrome storage is unavailable. Your changes have not been saved.',
    );
  },
};
