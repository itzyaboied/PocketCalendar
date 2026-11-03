/** The persisted event shape, shared with version 1 JSON backups. */
export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  course: string;
}

export type EventDraft = Omit<CalendarEvent, 'id'>;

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
}

export interface MergeResult {
  events: CalendarEvent[];
  added: number;
  skipped: number;
}
