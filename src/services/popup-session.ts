import {
  parseEventDraftSession,
  parseImportSession,
} from '../domain/popup-session';
import type { EventDraftSession, ImportSession } from '../domain/popup-session';

// Chrome destroys the popup page whenever the user clicks away. This keeps
// unfinished work on the device so reopening continues where they left off.
// It is read synchronously so the popup never flashes the wrong page.
const PREFIX = 'pocket-calendar:session:';
const EVENT_DRAFT = 'event-draft';
const IMPORT = 'import';

function read(key: string): unknown {
  try {
    const text = localStorage.getItem(PREFIX + key);
    return text === null ? undefined : (JSON.parse(text) as unknown);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    // Storage may be full or blocked; losing a draft must never break the app.
    return false;
  }
}

function clear(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}

/** A remembered choice from a fixed list, such as the open page. */
export function readSessionChoice<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const value = read(key);
  return allowed.find((option) => option === value) ?? fallback;
}

export function writeSessionChoice(key: string, value: string) {
  write(key, value);
}

export function readEventDraft(): EventDraftSession | null {
  return parseEventDraftSession(read(EVENT_DRAFT));
}

export function saveEventDraft(session: EventDraftSession) {
  write(EVENT_DRAFT, session);
}

export function clearEventDraft() {
  clear(EVENT_DRAFT);
}

export function readImportSession(): ImportSession | null {
  return parseImportSession(read(IMPORT));
}

/** A very large syllabus may not fit; keep the smaller fields rather than nothing. */
export function saveImportSession(session: ImportSession) {
  if (write(IMPORT, session)) return;
  if (write(IMPORT, { ...session, candidates: [] })) return;
  if (!write(IMPORT, { ...session, candidates: [], text: '' })) clear(IMPORT);
}

export function clearImportSession() {
  clear(IMPORT);
}
