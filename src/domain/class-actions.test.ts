import { describe, expect, it } from 'vitest';
import {
  changeEventClass,
  clearClassEvents,
  deleteClass,
  duplicateEvent,
  moveEventDate,
  undoClassAction,
} from './class-actions';
import type { ClassActionUndo } from './class-actions';
import type { CalendarEvent, ClassDefinition } from './types';

const first: CalendarEvent = {
  id: 'biology-exam',
  title: 'Biology exam',
  date: '2026-11-02',
  time: '09:30',
  course: 'Biology 101',
};
const second: CalendarEvent = {
  ...first,
  id: 'biology-lab',
  title: 'Biology lab',
  course: ' BIOLOGY   101 ',
};
const history: CalendarEvent = {
  ...first,
  id: 'history-paper',
  title: 'History paper',
  course: 'History',
};
const classes: ClassDefinition[] = [
  { name: 'Biology 101', color: '#147a67' },
  { name: 'History', color: '#ad5d12' },
];
const state = { events: [first, second, history], classes };

function requiredUndo(value: { undo?: ClassActionUndo }): ClassActionUndo {
  if (!value.undo) throw new Error('Missing undo patch');
  return value.undo;
}

describe('class event actions', () => {
  it('clears all normalized class events while preserving the named class and its color', () => {
    const cleared = clearClassEvents(state, ' biology  101 ');
    expect(cleared.events).toEqual([history]);
    expect(cleared.classes).toEqual(classes);
    expect(cleared.result).toBe(2);
    const restored = undoClassAction(
      { events: cleared.events, classes: cleared.classes ?? [] },
      requiredUndo(cleared),
    );
    expect(restored.events).toEqual([history, first, second]);
    expect(state.events).toEqual([first, second, history]);
  });

  it('retains a legacy event-only class after clearing and does not invent an unassigned class', () => {
    const cleared = clearClassEvents(
      { events: [first], classes: [] },
      'biology 101',
    );
    expect(cleared.classes).toEqual([
      {
        name: 'Biology 101',
        color: expect.stringMatching(/^#[a-f\d]{6}$/) as string,
      },
    ]);
    const unassigned = clearClassEvents(
      { events: [{ ...first, course: '' }], classes: [] },
      '',
    );
    expect(unassigned.events).toEqual([]);
    expect(unassigned.classes).toBeUndefined();
  });

  it('deletes a class and its events, and undo restores IDs without replacing later changes', () => {
    const removed = deleteClass(state, 'BIOLOGY 101', 'delete-events');
    expect(removed.events).toEqual([history]);
    expect(removed.classes).toEqual([classes[1]]);
    const laterHistory = { ...history, title: 'Updated History paper' };
    const laterClasses = [
      { name: 'Biology 101', color: '#7250aa' },
      classes[1]!,
    ];
    const restored = undoClassAction(
      { events: [laterHistory], classes: laterClasses },
      requiredUndo(removed),
    );
    expect(restored.events).toEqual([laterHistory, first, second]);
    expect(restored.classes).toEqual(laterClasses);
  });

  it('can remove a class while keeping its events unassigned and undo preserves later event edits', () => {
    const removed = deleteClass(state, 'Biology 101', 'unassign-events');
    expect(removed.events).toEqual([
      { ...first, course: '' },
      { ...second, course: '' },
      history,
    ]);
    expect(removed.classes).toEqual([classes[1]]);
    const laterFirst = { ...first, title: 'Renamed after removal', course: '' };
    const movedSecond = { ...second, course: 'History' };
    const restored = undoClassAction(
      {
        events: [laterFirst, movedSecond, history],
        classes: removed.classes ?? [],
      },
      requiredUndo(removed),
    );
    expect(restored.events).toEqual([
      { ...laterFirst, course: first.course },
      movedSecond,
      history,
    ]);
    expect(restored.classes).toEqual([classes[1], classes[0]]);
  });

  it('moves only the selected event to an existing canonical class and preserves all other attributes', () => {
    const moved = changeEventClass(state, first.id, ' HISTORY ');
    expect(moved.events).toEqual([
      { ...first, course: 'History' },
      second,
      history,
    ]);
    expect(moved.classes).toEqual(classes);
    const newClass = changeEventClass(state, first.id, '  Chemistry   201 ');
    expect(newClass.events).toEqual([
      { ...first, course: 'Chemistry 201' },
      second,
      history,
    ]);
    expect(newClass.classes?.at(-1)).toMatchObject({ name: 'Chemistry 201' });
    expect(changeEventClass(state, first.id, '').events[0]).toEqual({
      ...first,
      course: '',
    });
  });

  it('moves dates without changing event IDs, times, titles or class assignments', () => {
    expect(moveEventDate(state, first.id, '2028-02-29').events).toEqual([
      { ...first, date: '2028-02-29' },
      second,
      history,
    ]);
  });

  it('duplicates identical content deliberately with a fresh ID', () => {
    const copied = duplicateEvent(state, first.id);
    expect(copied.result).toEqual({
      ...first,
      id: expect.any(String) as string,
    });
    expect(copied.result.id).not.toBe(first.id);
    expect(copied.events).toEqual([...state.events, copied.result]);
  });

  it('rejects missing events, invalid dates, overlong classes and deletion of the system group', () => {
    expect(() => changeEventClass(state, 'missing', 'History')).toThrow(
      'no longer exists',
    );
    expect(() => duplicateEvent(state, 'missing')).toThrow('no longer exists');
    expect(() => moveEventDate(state, first.id, '2026-02-29')).toThrow(
      'valid date',
    );
    expect(() => changeEventClass(state, first.id, 'a'.repeat(81))).toThrow(
      'class name',
    );
    expect(() => deleteClass(state, '', 'delete-events')).toThrow(
      'not a deletable class',
    );
  });
});
