import {
  defaultClassColor,
  mergeClasses,
  normalizeClassName,
  upsertClass,
  validateClassDefinition,
} from './classes';
import { validDate } from './dates';
import type { CalendarEvent, ClassDefinition } from './types';

export type DeleteClassMode = 'delete-events' | 'unassign-events';

interface CalendarState {
  events: readonly CalendarEvent[];
  classes: readonly ClassDefinition[];
}

/** Undo restores only what an action changed, preserving later unrelated edits. */
export interface ClassActionUndo {
  events: CalendarEvent[];
  classes: ClassDefinition[];
  courses: { id: string; course: string }[];
}

export interface ClassActionResult<T> {
  events: CalendarEvent[];
  classes?: ClassDefinition[];
  result: T;
  undo?: ClassActionUndo;
}

function normalizedName(name: string): string {
  if (typeof name !== 'string') throw new Error('Enter a valid class name.');
  if (!name.trim()) return '';
  return validateClassDefinition({ name, color: defaultClassColor(name) }).name;
}

function findEvent(
  events: readonly CalendarEvent[],
  id: string,
): CalendarEvent {
  const event = events.find((item) => item.id === id);
  if (!event)
    throw new Error('This event no longer exists. Refresh and try again.');
  return event;
}

function definitionFor(state: CalendarState, name: string): ClassDefinition {
  const key = normalizeClassName(name);
  const saved = state.classes.find(
    (entry) => normalizeClassName(entry.name) === key,
  );
  if (saved) return saved;
  const existing = state.events.find(
    (event) => normalizeClassName(event.course) === key,
  );
  const canonical = normalizedName(existing?.course ?? name);
  return { name: canonical, color: defaultClassColor(canonical) };
}

export function deleteSingleEvent(
  state: CalendarState,
  id: string,
): ClassActionResult<void> {
  const event = findEvent(state.events, id);
  return {
    events: state.events.filter((item) => item.id !== id),
    result: undefined,
    undo: { events: [event], classes: [], courses: [] },
  };
}

/** Clearing keeps an explicit class definition even for legacy event-only classes. */
export function clearClassEvents(
  state: CalendarState,
  name: string,
): ClassActionResult<number> {
  const canonical = normalizedName(name);
  const key = normalizeClassName(canonical);
  const removed = state.events.filter(
    (event) => normalizeClassName(event.course) === key,
  );
  return {
    events: state.events.filter(
      (event) => normalizeClassName(event.course) !== key,
    ),
    ...(key
      ? { classes: upsertClass(state.classes, definitionFor(state, canonical)) }
      : {}),
    result: removed.length,
    undo: { events: removed, classes: [], courses: [] },
  };
}

export function deleteClass(
  state: CalendarState,
  name: string,
  mode: DeleteClassMode,
): ClassActionResult<number> {
  const canonical = normalizedName(name);
  const key = normalizeClassName(canonical);
  if (!key) throw new Error('Unassigned events are not a deletable class.');
  if (mode !== 'delete-events' && mode !== 'unassign-events') {
    throw new Error('Choose whether to delete or keep the class events.');
  }
  const removedClasses = state.classes.filter(
    (entry) => normalizeClassName(entry.name) === key,
  );
  const matching = state.events.filter(
    (event) => normalizeClassName(event.course) === key,
  );
  return {
    events:
      mode === 'delete-events'
        ? state.events.filter(
            (event) => normalizeClassName(event.course) !== key,
          )
        : state.events.map((event) =>
            normalizeClassName(event.course) === key
              ? { ...event, course: '' }
              : event,
          ),
    classes: state.classes.filter(
      (entry) => normalizeClassName(entry.name) !== key,
    ),
    result: matching.length,
    undo: {
      events: mode === 'delete-events' ? matching : [],
      classes: removedClasses,
      courses:
        mode === 'unassign-events'
          ? matching.map(({ id, course }) => ({ id, course }))
          : [],
    },
  };
}

export function changeEventClass(
  state: CalendarState,
  id: string,
  name: string,
): ClassActionResult<void> {
  findEvent(state.events, id);
  const canonical = normalizedName(name);
  const definition = canonical ? definitionFor(state, canonical) : null;
  return {
    events: state.events.map((event) =>
      event.id === id ? { ...event, course: definition?.name ?? '' } : event,
    ),
    ...(definition ? { classes: upsertClass(state.classes, definition) } : {}),
    result: undefined,
  };
}

export function moveEventDate(
  state: CalendarState,
  id: string,
  date: string,
): ClassActionResult<void> {
  const moved = findEvent(state.events, id);
  if (!validDate(date))
    throw new Error('Choose a valid date between 1900 and 2200.');
  if (moved.repeat?.until !== undefined && date > moved.repeat.until) {
    throw new Error(
      'This event stops repeating before that date. Edit the event to change when it ends.',
    );
  }
  return {
    events: state.events.map((event) =>
      event.id === id ? { ...event, date } : event,
    ),
    result: undefined,
  };
}

export function duplicateEvent(
  state: CalendarState,
  id: string,
): ClassActionResult<CalendarEvent> {
  const event = findEvent(state.events, id);
  const duplicate = { ...event, id: crypto.randomUUID() };
  return { events: [...state.events, duplicate], result: duplicate };
}

export function undoClassAction(
  state: CalendarState,
  undo: ClassActionUndo,
): ClassActionResult<void> {
  const ids = new Set(state.events.map((event) => event.id));
  const courses = new Map(undo.courses.map(({ id, course }) => [id, course]));
  const current = state.events.map((event) => {
    const previous = courses.get(event.id);
    return previous !== undefined && !normalizeClassName(event.course)
      ? { ...event, course: previous }
      : event;
  });
  return {
    events: [...current, ...undo.events.filter((event) => !ids.has(event.id))],
    ...(undo.classes.length
      ? { classes: mergeClasses(state.classes, undo.classes) }
      : {}),
    result: undefined,
  };
}
