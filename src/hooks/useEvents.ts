import { useEffect, useRef, useState } from 'react';
import { createEvent, mergeEvents } from '../domain/events';
import {
  changeEventClass as changeClass,
  clearClassEvents as clearEvents,
  deleteClass as removeClass,
  deleteSingleEvent,
  duplicateEvent as duplicate,
  moveEventDate as moveDate,
  undoClassAction,
} from '../domain/class-actions';
import type { ClassActionUndo, DeleteClassMode } from '../domain/class-actions';
import {
  defaultClassColor,
  mergeClasses,
  normalizeClassName,
  parseStoredClasses,
  upsertClass,
  validateClassDefinition,
} from '../domain/classes';
import type {
  CalendarEvent,
  ClassDefinition,
  EventDraft,
  MergeResult,
} from '../domain/types';
import { eventStorage } from '../services/event-storage';
import type { EventStorage } from '../services/event-storage';
import { errorMessage } from '../services/errors';

/** A single persistence boundary: no optimistic success, stale writes, or parallel mutations. */
export function useEvents(storage: EventStorage = eventStorage) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [classes, setClasses] = useState<ClassDefinition[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const currentEvents = useRef<CalendarEvent[]>([]);
  const currentClasses = useRef<ClassDefinition[]>([]);
  const loaded = useRef(false);
  const writing = useRef(false);
  const deleted = useRef<ClassActionUndo | null>(null);

  useEffect(() => {
    let active = true;
    loaded.current = false;
    async function load() {
      try {
        const [saved, savedClasses] = await Promise.all([
          storage.load(),
          storage.loadClasses ? storage.loadClasses() : Promise.resolve([]),
        ]);
        const parsedClasses = parseStoredClasses(savedClasses);
        if (!active) return;
        currentEvents.current = saved;
        currentClasses.current = parsedClasses;
        loaded.current = true;
        setEvents(saved);
        setClasses(parsedClasses);
        setLoadError(null);
        setIsLoading(false);
      } catch (error) {
        if (!active) return;
        setLoadError(errorMessage(error));
        setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [storage, loadVersion]);

  async function commit<T>(
    transform: (
      current: readonly CalendarEvent[],
      savedClasses: readonly ClassDefinition[],
    ) => {
      events: CalendarEvent[];
      classes?: ClassDefinition[];
      result: T;
      undo?: ClassActionUndo;
    },
  ): Promise<T> {
    if (!loaded.current)
      throw new Error(
        'Events have not loaded. Retry loading before making changes.',
      );
    if (writing.current)
      throw new Error('A save is already in progress. Please wait.');
    writing.current = true;
    setIsSaving(true);
    try {
      const next = transform(currentEvents.current, currentClasses.current);
      if (next.classes === undefined) await storage.save(next.events);
      else await storage.save(next.events, next.classes);
      currentEvents.current = next.events;
      setEvents(next.events);
      if (next.classes !== undefined) {
        currentClasses.current = next.classes;
        setClasses(next.classes);
      }
      if (next.undo !== undefined) deleted.current = next.undo;
      return next.result;
    } finally {
      writing.current = false;
      setIsSaving(false);
    }
  }

  async function saveEvent(draft: EventDraft, id?: string): Promise<void> {
    const item = createEvent(draft, id);
    await commit((current) => ({
      events: [...current.filter((event) => event.id !== id), item],
      result: undefined,
    }));
  }

  async function deleteEvent(event: CalendarEvent): Promise<void> {
    await commit((current, savedClasses) =>
      deleteSingleEvent({ events: current, classes: savedClasses }, event.id),
    );
  }

  async function undoDelete(): Promise<void> {
    const undo = deleted.current;
    if (!undo) return;
    await commit((current, savedClasses) =>
      undoClassAction({ events: current, classes: savedClasses }, undo),
    );
    deleted.current = null;
  }

  async function merge(
    incoming: readonly CalendarEvent[],
    transformClasses?: (saved: readonly ClassDefinition[]) => ClassDefinition[],
  ): Promise<MergeResult> {
    return commit((current, savedClasses) => {
      const result = mergeEvents(current, incoming);
      return {
        events: result.events,
        ...(transformClasses
          ? { classes: transformClasses(savedClasses) }
          : {}),
        result,
      };
    });
  }

  async function importEvents(
    drafts: readonly EventDraft[],
    classDefinition?: ClassDefinition,
  ): Promise<MergeResult> {
    const incoming = drafts.map((draft) => {
      const definition = validateClassDefinition({
        name: draft.course,
        color:
          typeof draft.course === 'string'
            ? defaultClassColor(draft.course)
            : '#284cc2',
      });
      return createEvent({ ...draft, course: definition.name });
    });
    if (classDefinition === undefined) return merge(incoming);
    const definition = validateClassDefinition(classDefinition);
    if (
      incoming.some(
        (event) =>
          normalizeClassName(event.course) !==
          normalizeClassName(definition.name),
      )
    ) {
      throw new Error('Every imported event must belong to the chosen class.');
    }
    return merge(incoming, (saved) => upsertClass(saved, definition));
  }

  async function restoreEvents(
    incoming: readonly CalendarEvent[],
    incomingClasses?: readonly ClassDefinition[],
  ): Promise<MergeResult> {
    const validated = incoming.map((event) => createEvent(event));
    if (incomingClasses === undefined) return merge(validated);
    const validatedClasses = parseStoredClasses(incomingClasses);
    return merge(validated, (saved) => mergeClasses(saved, validatedClasses));
  }

  async function saveClassColor(name: string, color: string): Promise<void> {
    const definition = validateClassDefinition({ name, color });
    await commit((current, savedClasses) => ({
      events: [...current],
      classes: upsertClass(savedClasses, definition),
      result: undefined,
    }));
  }

  async function clearClassEvents(name: string): Promise<number> {
    return commit((current, savedClasses) =>
      clearEvents({ events: current, classes: savedClasses }, name),
    );
  }

  async function deleteClass(
    name: string,
    mode: DeleteClassMode,
  ): Promise<number> {
    return commit((current, savedClasses) =>
      removeClass({ events: current, classes: savedClasses }, name, mode),
    );
  }

  async function changeEventClass(id: string, name: string): Promise<void> {
    return commit((current, savedClasses) =>
      changeClass({ events: current, classes: savedClasses }, id, name),
    );
  }

  async function moveEventDate(id: string, date: string): Promise<void> {
    return commit((current, savedClasses) =>
      moveDate({ events: current, classes: savedClasses }, id, date),
    );
  }

  async function duplicateEvent(id: string): Promise<CalendarEvent> {
    return commit((current, savedClasses) =>
      duplicate({ events: current, classes: savedClasses }, id),
    );
  }

  function retryLoad() {
    if (writing.current) return;
    loaded.current = false;
    setIsLoading(true);
    setLoadError(null);
    setLoadVersion((version) => version + 1);
  }

  return {
    events,
    classes,
    isLoading,
    isSaving,
    loadError,
    saveEvent,
    deleteEvent,
    undoDelete,
    importEvents,
    restoreEvents,
    saveClassColor,
    clearClassEvents,
    deleteClass,
    changeEventClass,
    moveEventDate,
    duplicateEvent,
    retryLoad,
  };
}
