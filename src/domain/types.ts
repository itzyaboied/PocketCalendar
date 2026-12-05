export type RepeatFrequency =
  'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';

/** A repeating event is stored once; `date` is its first occurrence. */
export interface EventRepeat {
  frequency: RepeatFrequency;
  /** Last date it may occur on (inclusive). Absent means it never ends. */
  until?: string;
}

/**
 * The persisted event shape, shared with version 1 JSON backups. `details`
 * and `repeat` are left out when unused, so older data and backups stay valid.
 */
export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  course: string;
  details?: string;
  repeat?: EventRepeat;
}

export type EventDraft = Omit<CalendarEvent, 'id'>;

/** Class colors live beside events so existing event and backup records stay compatible. */
export interface ClassDefinition {
  name: string;
  color: string;
}

export interface SyllabusCandidate {
  date: string;
  title: string;
  source: string;
  review: string;
}

export type DateOrder = 'mdy' | 'dmy';

export interface BackupData {
  version: 1;
  events: CalendarEvent[];
  classes?: ClassDefinition[];
}

export interface MergeResult {
  events: CalendarEvent[];
  added: number;
  skipped: number;
}
