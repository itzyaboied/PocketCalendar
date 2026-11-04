import { parseStoredEvents } from '../domain/events';
import { parseStoredClasses } from '../domain/classes';
import type { CalendarEvent, ClassDefinition } from '../domain/types';

export interface EventStorage {
  load: () => Promise<CalendarEvent[]>;
  loadClasses?: () => Promise<ClassDefinition[]>;
  save: (
    events: readonly CalendarEvent[],
    classes?: readonly ClassDefinition[],
  ) => Promise<void>;
}

const PREVIEW_KEY = 'pocket-calendar:preview:events';
const PREVIEW_CLASSES_KEY = 'pocket-calendar:preview:classes';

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
  async loadClasses() {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const data = await chrome.storage.local.get('classes');
      return parseStoredClasses(data.classes);
    }
    if (import.meta.env.DEV) {
      const text = localStorage.getItem(PREVIEW_CLASSES_KEY);
      return parseStoredClasses(text === null ? undefined : JSON.parse(text));
    }
    throw new Error(
      'Chrome storage is unavailable. Open Pocket Calendar from the extension toolbar.',
    );
  },
  async save(events, classes) {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({
        events: [...events],
        ...(classes === undefined ? {} : { classes: [...classes] }),
      });
      return;
    }
    if (import.meta.env.DEV) {
      const previousClasses = localStorage.getItem(PREVIEW_CLASSES_KEY);
      if (classes !== undefined) {
        localStorage.setItem(PREVIEW_CLASSES_KEY, JSON.stringify(classes));
      }
      try {
        localStorage.setItem(PREVIEW_KEY, JSON.stringify(events));
      } catch (error) {
        if (classes !== undefined) {
          if (previousClasses === null)
            localStorage.removeItem(PREVIEW_CLASSES_KEY);
          else localStorage.setItem(PREVIEW_CLASSES_KEY, previousClasses);
        }
        throw error;
      }
      return;
    }
    throw new Error(
      'Chrome storage is unavailable. Your changes have not been saved.',
    );
  },
};
