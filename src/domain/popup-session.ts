import { validDate } from './dates';
import { MAX_DETAILS_LENGTH } from './events';
import { isRepeatFrequency } from './recurrence';
import type {
  DateOrder,
  EventDraft,
  EventRepeat,
  SyllabusCandidate,
} from './types';

/** An unsaved event form, tied to the day (and event) it was opened for. */
export interface EventDraftSession {
  selectedDate: string;
  eventId: string | null;
  draft: EventDraft;
}

export interface ImportSessionCandidate extends SyllabusCandidate {
  id: string;
  included: boolean;
}

/** Everything on the Import page that would otherwise be lost with the popup. */
export interface ImportSession {
  course: string;
  colorChoice: { classKey: string; color: string } | null;
  year: string;
  order: DateOrder;
  text: string;
  candidates: ImportSessionCandidate[];
}

const MAX_TEXT_LENGTH = 1_500_000;
const MAX_CANDIDATES = 20_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, maxLength: number): string | null {
  return typeof value === 'string' && value.length <= maxLength ? value : null;
}

/** `undefined` when absent, `null` when present but malformed. */
function optionalRepeat(value: unknown): EventRepeat | undefined | null {
  if (value === undefined) return undefined;
  if (!isRecord(value) || !isRepeatFrequency(value.frequency)) return null;
  if (value.until === undefined) return { frequency: value.frequency };
  const until = text(value.until, 10);
  return until === null ? null : { frequency: value.frequency, until };
}

/** Stored drafts are untrusted input: anything malformed is simply dropped. */
export function parseEventDraftSession(
  value: unknown,
): EventDraftSession | null {
  if (!isRecord(value) || !isRecord(value.draft)) return null;
  const { selectedDate, eventId, draft } = value;
  const title = text(draft.title, 180);
  const date = text(draft.date, 10);
  const time = text(draft.time, 5);
  const course = text(draft.course, 80);
  const details =
    draft.details === undefined ? '' : text(draft.details, MAX_DETAILS_LENGTH);
  const repeat = optionalRepeat(draft.repeat);
  if (
    details === null ||
    repeat === null ||
    !validDate(selectedDate) ||
    (eventId !== null && text(eventId, 200) === null) ||
    title === null ||
    date === null ||
    time === null ||
    course === null
  ) {
    return null;
  }
  return {
    selectedDate,
    eventId: typeof eventId === 'string' ? eventId : null,
    draft: {
      title,
      date,
      time,
      course,
      ...(details ? { details } : {}),
      ...(repeat ? { repeat } : {}),
    },
  };
}

function parseCandidate(value: unknown): ImportSessionCandidate | null {
  if (!isRecord(value)) return null;
  const id = text(value.id, 20);
  const date = text(value.date, 10);
  const title = text(value.title, 2_000);
  const source = text(value.source, 10_000);
  const review = text(value.review, 10_000);
  if (
    id === null ||
    date === null ||
    title === null ||
    source === null ||
    review === null ||
    typeof value.included !== 'boolean'
  ) {
    return null;
  }
  return { id, date, title, source, review, included: value.included };
}

export function parseImportSession(value: unknown): ImportSession | null {
  if (!isRecord(value)) return null;
  const course = text(value.course, 80);
  const year = text(value.year, 10);
  const syllabus = text(value.text, MAX_TEXT_LENGTH);
  if (
    course === null ||
    year === null ||
    syllabus === null ||
    (value.order !== 'mdy' && value.order !== 'dmy') ||
    !Array.isArray(value.candidates) ||
    value.candidates.length > MAX_CANDIDATES
  ) {
    return null;
  }
  const candidates: ImportSessionCandidate[] = [];
  for (const entry of value.candidates as unknown[]) {
    const candidate = parseCandidate(entry);
    if (!candidate) return null;
    candidates.push(candidate);
  }
  let colorChoice: ImportSession['colorChoice'] = null;
  if (isRecord(value.colorChoice)) {
    const classKey = text(value.colorChoice.classKey, 80);
    const color = text(value.colorChoice.color, 7);
    if (classKey !== null && color !== null && /^#[\da-f]{6}$/i.test(color)) {
      colorChoice = { classKey, color };
    }
  }
  return {
    course,
    colorChoice,
    year,
    order: value.order,
    text: syllabus,
    candidates,
  };
}
