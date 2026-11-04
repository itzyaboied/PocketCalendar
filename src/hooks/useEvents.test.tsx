import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createEvent, parseStoredEvents } from '../domain/events';
import type {
  CalendarEvent,
  ClassDefinition,
  EventDraft,
} from '../domain/types';
import type { EventStorage } from '../services/event-storage';
import { useEvents } from './useEvents';

const exam: EventDraft = {
  title: 'Midterm',
  date: '2026-10-28',
  time: '',
  course: 'Biology 101',
};

function createStorage(
  initial: readonly CalendarEvent[] = [],
  classes: readonly ClassDefinition[] = [],
) {
  return {
    load: vi.fn<EventStorage['load']>().mockResolvedValue([...initial]),
    loadClasses: vi
      .fn<() => Promise<ClassDefinition[]>>()
      .mockResolvedValue([...classes]),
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
  it('persists class deletion atomically and restores its events and color with undo', async () => {
    const existing = createEvent(exam, 'existing-id');
    const other = createEvent(
      { ...exam, title: 'History essay', course: 'History' },
      'other-id',
    );
    const definition = { name: 'Biology 101', color: '#147a67' };
    const storage = createStorage([existing, other], [definition]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      expect(
        await result.current.deleteClass(' biology  101 ', 'delete-events'),
      ).toBe(1);
    });
    expect(result.current.events).toEqual([other]);
    expect(result.current.classes).toEqual([]);
    expect(storage.save).toHaveBeenLastCalledWith([other], []);
    await act(async () => {
      await result.current.undoDelete();
    });
    expect(result.current.events).toEqual([other, existing]);
    expect(result.current.classes).toEqual([definition]);
    expect(storage.save).toHaveBeenLastCalledWith(
      [other, existing],
      [definition],
    );
  });

  it('keeps displayed data and the previous undo action when a bulk deletion write fails', async () => {
    const first = createEvent(exam, 'first-id');
    const second = createEvent({ ...exam, title: 'Final' }, 'second-id');
    const definition = { name: 'Biology 101', color: '#147a67' };
    const storage = createStorage([first, second], [definition]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.deleteEvent(first);
    });
    storage.save.mockRejectedValueOnce(new Error('Bulk save failed'));
    await act(async () => {
      await expect(
        result.current.deleteClass('Biology 101', 'delete-events'),
      ).rejects.toThrow('Bulk save failed');
    });
    expect(result.current.events).toEqual([second]);
    expect(result.current.classes).toEqual([definition]);
    await act(async () => {
      await result.current.undoDelete();
    });
    expect(result.current.events).toEqual([second, first]);
    expect(result.current.classes).toEqual([definition]);
  });

  it('runs class movement, date movement and deliberate duplication through the persistence boundary', async () => {
    const existing = createEvent({ ...exam, time: '09:30' }, 'existing-id');
    const storage = createStorage([existing]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await result.current.changeEventClass(existing.id, ' History ');
    });
    expect(result.current.events[0]).toEqual({
      ...existing,
      course: 'History',
    });
    expect(storage.save).toHaveBeenLastCalledWith(
      result.current.events,
      result.current.classes,
    );
    await act(async () => {
      await result.current.moveEventDate(existing.id, '2028-02-29');
    });
    const moved = { ...existing, course: 'History', date: '2028-02-29' };
    expect(result.current.events).toEqual([moved]);
    await act(async () => {
      await result.current.duplicateEvent(existing.id);
    });
    expect(result.current.events).toHaveLength(2);
    expect(result.current.events[1]).toEqual({
      ...moved,
      id: expect.any(String) as string,
    });
    expect(result.current.events[1]?.id).not.toBe(existing.id);
  });

  it('retains an empty class when clearing its events and can retry a failed clear', async () => {
    const existing = createEvent(exam, 'existing-id');
    const definition = { name: 'Biology 101', color: '#147a67' };
    const storage = createStorage([existing], [definition]);
    storage.save.mockRejectedValueOnce(new Error('Clear failed'));
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(async () => {
      await expect(
        result.current.clearClassEvents('Biology 101'),
      ).rejects.toThrow('Clear failed');
    });
    expect(result.current.events).toEqual([existing]);
    await act(async () => {
      expect(await result.current.clearClassEvents('Biology 101')).toBe(1);
    });
    expect(result.current.events).toEqual([]);
    expect(result.current.classes).toEqual([definition]);
    await act(async () => {
      await result.current.undoDelete();
    });
    expect(result.current.events).toEqual([existing]);
  });

  it('saves an imported class and events in the same persistence call', async () => {
    const storage = createStorage();
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    const definition = { name: 'Biology 101', color: '#147a67' };

    await act(async () => {
      await result.current.importEvents([exam], definition);
    });

    expect(result.current.classes).toEqual([definition]);
    expect(result.current.events).toHaveLength(1);
    expect(storage.save).toHaveBeenCalledExactlyOnceWith(
      result.current.events,
      [definition],
    );
  });

  it('does not display changed class colors or imported events after their atomic save fails', async () => {
    const existing = createEvent(exam, 'existing');
    const definition = { name: 'Biology 101', color: '#147a67' };
    const storage = createStorage([existing], [definition]);
    storage.save.mockRejectedValueOnce(
      new Error('Class and event save failed'),
    );
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.importEvents([{ ...exam, title: 'Final' }], {
          ...definition,
          color: '#7250aa',
        }),
      ).rejects.toThrow('Class and event save failed');
    });

    expect(result.current.events).toEqual([existing]);
    expect(result.current.classes).toEqual([definition]);
    await act(async () => {
      await result.current.saveEvent({ ...exam, title: 'Retry event' });
    });
    expect(result.current.events.map((event) => event.title)).toEqual([
      'Midterm',
      'Retry event',
    ]);
    expect(result.current.classes).toEqual([definition]);
  });

  it('blocks event and color writes when class metadata could not be loaded', async () => {
    const storage = createStorage([createEvent(exam, 'existing')]);
    storage.loadClasses.mockRejectedValueOnce(
      new Error('Saved class color is invalid'),
    );
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.loadError).toBe('Saved class color is invalid');

    await act(async () => {
      await expect(result.current.saveEvent(exam)).rejects.toThrow(
        'not loaded',
      );
      await expect(
        result.current.saveClassColor('Biology 101', '#7250aa'),
      ).rejects.toThrow('not loaded');
    });
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('retains a class color after failed customization and preserves every event when retrying', async () => {
    const existing = createEvent(exam, 'existing-id');
    const definition = { name: 'Biology 101', color: '#147a67' };
    const storage = createStorage([existing], [definition]);
    storage.save.mockRejectedValueOnce(new Error('Color save failed'));
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.saveClassColor('biology 101', '#7250aa'),
      ).rejects.toThrow('Color save failed');
    });
    expect(result.current.classes).toEqual([definition]);
    expect(result.current.events).toEqual([existing]);
    await act(async () => {
      await result.current.saveClassColor('biology 101', '#7250aa');
    });
    expect(result.current.events).toEqual([existing]);
    expect(result.current.classes).toEqual([
      { name: 'Biology 101', color: '#7250aa' },
    ]);
    expect(storage.save).toHaveBeenLastCalledWith(
      [existing],
      result.current.classes,
    );
  });

  it('requires a class on every imported candidate before writing', async () => {
    const storage = createStorage();
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.importEvents([exam, { ...exam, course: '  ' }]),
      ).rejects.toThrow('class name');
      await expect(
        result.current.importEvents([exam], {
          name: 'History',
          color: '#ad5d12',
        }),
      ).rejects.toThrow('chosen class');
    });
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('keeps existing colors while restoring optional backup classes, and supports legacy backups', async () => {
    const definition = { name: 'Biology 101', color: '#147a67' };
    const storage = createStorage([], [definition]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.restoreEvents(
        [createEvent(exam, 'backup-id')],
        [
          { name: 'biology 101', color: '#7250aa' },
          { name: 'History', color: '#ad5d12' },
        ],
      );
    });
    expect(result.current.classes).toEqual([
      definition,
      { name: 'History', color: '#ad5d12' },
    ]);
    expect(result.current.events[0]?.id).not.toBe('backup-id');
    await act(async () => {
      await result.current.restoreEvents([]);
    });
    expect(result.current.classes).toEqual([
      definition,
      { name: 'History', color: '#ad5d12' },
    ]);
    expect(storage.save).toHaveBeenLastCalledWith(result.current.events);
  });

  it('validates restored classes before persisting any incoming events', async () => {
    const existing = createEvent(exam, 'existing-id');
    const storage = createStorage([existing]);
    const { result } = renderHook(() => useEvents(storage));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await expect(
        result.current.restoreEvents(
          [createEvent({ ...exam, title: 'New restored exam' })],
          [{ name: 'History', color: 'invalid' }],
        ),
      ).rejects.toThrow('class color');
    });
    expect(storage.save).not.toHaveBeenCalled();
    expect(result.current.events).toEqual([existing]);
  });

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
