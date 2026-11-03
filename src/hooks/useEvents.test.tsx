import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createEvent, parseStoredEvents } from '../domain/events';
import type { CalendarEvent, EventDraft } from '../domain/types';
import type { EventStorage } from '../services/event-storage';
import { useEvents } from './useEvents';

const exam: EventDraft = {
  title: 'Midterm',
  date: '2026-10-28',
  time: '',
  course: 'Biology 101',
};

function createStorage(initial: readonly CalendarEvent[] = []) {
  return {
    load: vi.fn<EventStorage['load']>().mockResolvedValue([...initial]),
    save: vi.fn<EventStorage['save']>().mockResolvedValue(undefined),
  };
}

function deferredSave() {
  let finish: (() => void) | undefined;
  const promise = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return {
    promise,
    resolve() {
      if (!finish) throw new Error('The deferred save was not initialized.');
      finish();
    },
  };
}

describe('useEvents storage safety', () => {
  it('retains existing legacy events and their identifiers when adding an event', async () => {
    const legacy = parseStoredEvents([
      { id: 'legacy-id', title: 'Existing exam', date: '2026-10-20' },
    ]);
    const storage = createStorage(legacy);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.events).toEqual(legacy);
    expect(storage.save).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.saveEvent(exam);
    });

    expect(result.current.events).toHaveLength(2);
    expect(result.current.events[0]).toEqual(legacy[0]);
    expect(storage.save).toHaveBeenCalledWith(result.current.events);
  });

  it('blocks writes after an initial load failure rather than overwriting saved data', async () => {
    const storage = createStorage();
    storage.load.mockRejectedValueOnce(new Error('Storage is unavailable'));
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() =>
      expect(result.current.loadError).toBe('Storage is unavailable'),
    );

    await act(async () => {
      await expect(result.current.saveEvent(exam)).rejects.toThrow(
        'Events have not loaded',
      );
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.events).toEqual([]);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('can retry a failed initial load and then preserve the recovered events', async () => {
    const existing = createEvent(exam, 'recovered-id');
    const storage = createStorage([existing]);
    storage.load.mockRejectedValueOnce(new Error('Temporary failure'));
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() =>
      expect(result.current.loadError).toBe('Temporary failure'),
    );

    act(() => result.current.retryLoad());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.loadError).toBeNull();
    expect(result.current.events).toEqual([existing]);
    await act(async () => {
      await result.current.saveEvent({ ...exam, title: 'Final' });
    });
    expect(result.current.events[0]?.id).toBe('recovered-id');
    expect(result.current.events).toHaveLength(2);
  });

  it('leaves both displayed and subsequent persisted events unchanged after a failed save', async () => {
    const existing = createEvent(exam, 'existing-id');
    const storage = createStorage([existing]);
    storage.save.mockRejectedValueOnce(new Error('Quota exceeded'));
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.saveEvent({ ...exam, title: 'Unsaved' }),
      ).rejects.toThrow('Quota exceeded');
    });

    expect(result.current.events).toEqual([existing]);
    expect(result.current.isSaving).toBe(false);

    await act(async () => {
      await result.current.saveEvent({ ...exam, title: 'Saved afterward' });
    });

    expect(result.current.events.map((event) => event.title)).toEqual([
      'Midterm',
      'Saved afterward',
    ]);
    expect(storage.save).toHaveBeenLastCalledWith(result.current.events);
  });

  it('rejects overlapping mutations before a pending save can be overwritten', async () => {
    const existing = createEvent(exam, 'existing-id');
    const storage = createStorage([existing]);
    const gate = deferredSave();
    storage.save.mockImplementationOnce(() => gate.promise);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let firstSave = Promise.resolve();
    act(() => {
      firstSave = result.current.saveEvent({ ...exam, title: 'First save' });
    });
    expect(result.current.isSaving).toBe(true);
    expect(result.current.events).toEqual([existing]);

    await act(async () => {
      await expect(
        result.current.saveEvent({ ...exam, title: 'Overlapping save' }),
      ).rejects.toThrow('already in progress');
      await expect(result.current.deleteEvent(existing)).rejects.toThrow(
        'already in progress',
      );
    });
    expect(storage.save).toHaveBeenCalledTimes(1);

    await act(async () => {
      gate.resolve();
      await firstSave;
    });

    expect(result.current.isSaving).toBe(false);
    expect(result.current.events.map((event) => event.title)).toEqual([
      'Midterm',
      'First save',
    ]);
  });

  it('validates every import candidate before writing any of them', async () => {
    const existing = createEvent(exam, 'existing-id');
    const storage = createStorage([existing]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.importEvents([
          { ...exam, title: 'Valid candidate' },
          { ...exam, title: 'Invalid candidate', date: '2026-02-30' },
        ]),
      ).rejects.toThrow('valid date');
    });

    expect(storage.save).not.toHaveBeenCalled();
    expect(result.current.events).toEqual([existing]);
    expect(result.current.isSaving).toBe(false);
  });

  it('persists delete and undo, preserving the deleted event identifier', async () => {
    const first = createEvent(exam, 'first-id');
    const second = createEvent({ ...exam, title: 'Final' }, 'second-id');
    const storage = createStorage([first, second]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.deleteEvent(first);
    });
    expect(result.current.events).toEqual([second]);
    expect(storage.save).toHaveBeenLastCalledWith([second]);

    await act(async () => {
      await result.current.undoDelete();
    });
    expect(result.current.events).toEqual([second, first]);
    expect(storage.save).toHaveBeenLastCalledWith([second, first]);

    await act(async () => {
      await result.current.undoDelete();
    });
    expect(storage.save).toHaveBeenCalledTimes(2);
  });

  it('retains undo after a failed restore write so the user can retry', async () => {
    const existing = createEvent(exam, 'existing-id');
    const storage = createStorage([existing]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.deleteEvent(existing);
    });
    storage.save.mockRejectedValueOnce(new Error('Write failed'));

    await act(async () => {
      await expect(result.current.undoDelete()).rejects.toThrow('Write failed');
    });
    expect(result.current.events).toEqual([]);

    await act(async () => {
      await result.current.undoDelete();
    });
    expect(result.current.events).toEqual([existing]);
  });

  it('deduplicates imports against saved events and other selected candidates', async () => {
    const existing = createEvent(exam, 'existing-id');
    const storage = createStorage([existing]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      const merged = await result.current.importEvents([
        { ...exam, title: ' MIDTERM ', course: 'biology 101 ' },
        { ...exam, title: 'Final' },
        { ...exam, title: 'FINAL' },
      ]);
      expect(merged.added).toBe(1);
      expect(merged.skipped).toBe(2);
    });

    expect(result.current.events.map((event) => event.title)).toEqual([
      'Midterm',
      'Final',
    ]);
    expect(result.current.events[0]?.id).toBe('existing-id');
    expect(storage.save).toHaveBeenCalledTimes(1);
  });

  it('deduplicates restored events by content and gives newly restored events fresh identifiers', async () => {
    const existing = createEvent(exam, 'existing-id');
    const incoming = createEvent({ ...exam, title: 'Final' }, 'backup-id');
    const storage = createStorage([existing]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      const merged = await result.current.restoreEvents([
        { ...existing, id: 'another-backup-id' },
        incoming,
        { ...incoming, id: 'duplicate-backup-id', title: ' FINAL ' },
      ]);
      expect(merged.added).toBe(1);
      expect(merged.skipped).toBe(2);
    });

    expect(result.current.events).toHaveLength(2);
    expect(result.current.events[0]?.id).toBe('existing-id');
    expect(result.current.events[1]?.id).not.toBe('backup-id');
    expect(result.current.events[1]?.title).toBe('Final');
    expect(storage.save).toHaveBeenLastCalledWith(result.current.events);
  });
});
