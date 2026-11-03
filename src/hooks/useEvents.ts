import { useEffect, useRef, useState } from 'react';
import { createEvent, mergeEvents } from '../domain/events';
import type { CalendarEvent, EventDraft, MergeResult } from '../domain/types';
import { eventStorage } from '../services/event-storage';
import type { EventStorage } from '../services/event-storage';
import { errorMessage } from '../services/errors';

/** A single persistence boundary: no optimistic success, stale writes, or parallel mutations. */
export function useEvents(storage: EventStorage = eventStorage) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadVersion, setLoadVersion] = useState(0);
  const currentEvents = useRef<CalendarEvent[]>([]);
  const loaded = useRef(false);
  const writing = useRef(false);
  const deleted = useRef<CalendarEvent | null>(null);

  useEffect(() => {
    let active = true;
    loaded.current = false;
    void storage
      .load()
      .then((saved) => {
        if (!active) return;
        currentEvents.current = saved;
        loaded.current = true;
        setEvents(saved);
        setLoadError(null);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(errorMessage(error));
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storage, loadVersion]);

  async function commit<T>(
    transform: (current: readonly CalendarEvent[]) => {
      events: CalendarEvent[];
      result: T;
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
      const next = transform(currentEvents.current);
      await storage.save(next.events);
      currentEvents.current = next.events;
      setEvents(next.events);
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
    await commit((current) => ({
      events: current.filter((item) => item.id !== event.id),
      result: undefined,
    }));
    deleted.current = event;
  }

  async function undoDelete(): Promise<void> {
    const event = deleted.current;
    if (!event) return;
    await commit((current) => ({
      events: [...current, event],
      result: undefined,
    }));
    deleted.current = null;
  }

  async function merge(
    incoming: readonly CalendarEvent[],
  ): Promise<MergeResult> {
    return commit((current) => {
      const result = mergeEvents(current, incoming);
      return { events: result.events, result };
    });
  }

  async function importEvents(
    drafts: readonly EventDraft[],
  ): Promise<MergeResult> {
    return merge(drafts.map((draft) => createEvent(draft)));
  }

  async function restoreEvents(
    incoming: readonly CalendarEvent[],
  ): Promise<MergeResult> {
    return merge(incoming.map((event) => createEvent(event)));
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
    isLoading,
    isSaving,
    loadError,
    saveEvent,
    deleteEvent,
    undoDelete,
    importEvents,
    restoreEvents,
    retryLoad,
  };
}
