import { useCallback, useId, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { groupClasses } from '../../domain/classes';
import type { ClassGroup } from '../../domain/classes';
import { addDays, fromIsoDate, toIsoDate } from '../../domain/dates';
import { repeatLabel } from '../../domain/recurrence';
import type {
  CalendarEvent,
  ClassDefinition,
  EventDraft,
} from '../../domain/types';
import { errorMessage } from '../../services/errors';
import {
  ChangeClassDialog,
  ClassDeleteDialog,
  EventEditDialog,
  MoveDateDialog,
} from './ClassActionDialogs';
import { EventContextMenu } from './EventContextMenu';
import type { ClassEventAction } from './EventContextMenu';
import { useLabels } from '../../hooks/useLabels';

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

type Tone = 'success' | 'error' | 'info';

export interface ClassesViewProps {
  events: readonly CalendarEvent[];
  classes: readonly ClassDefinition[];
  isSaving: boolean;
  onColorChange: (name: string, color: string) => Promise<void>;
  onNotify: (text: string, tone?: Tone) => void;
  onSaveEvent: (draft: EventDraft, id?: string) => Promise<void>;
  onDeleteEvent: (event: CalendarEvent) => Promise<void>;
  onClearClass: (name: string) => Promise<void>;
  onDeleteClass: (name: string) => Promise<void>;
  onChangeClass: (id: string, name: string) => Promise<void>;
  onMoveDate: (id: string, date: string) => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onShowInCalendar: (date: string) => void;
}

type DialogState =
  | { kind: 'edit' | 'change-class' | 'move-date'; event: CalendarEvent }
  | { kind: 'clear-events' | 'delete-class'; group: ClassGroup };

interface MenuState {
  event: CalendarEvent;
  anchor: { x: number; y: number };
  returnFocus: HTMLElement | null;
}

/** Plain-text summary for pasting into notes, chats, or other calendars. */
function eventDetails(event: CalendarEvent): string {
  return [
    event.title,
    longDateFormatter.format(fromIsoDate(event.date)),
    event.time || 'All day',
    event.course,
    repeatLabel(event),
    event.details,
  ]
    .filter(Boolean)
    .join(' · ');
}

interface ClassSectionProps {
  group: ClassGroup;
  isSaving: boolean;
  onColorChange: ClassesViewProps['onColorChange'];
  onNotify: ClassesViewProps['onNotify'];
  onEdit: (event: CalendarEvent) => void;
  onDelete: (event: CalendarEvent) => void;
  onClassAction: (
    kind: 'clear-events' | 'delete-class',
    group: ClassGroup,
  ) => void;
  onEventMenu: (
    event: CalendarEvent,
    mouseEvent: ReactMouseEvent<HTMLElement>,
  ) => void;
}

function ClassSection({
  group,
  isSaving,
  onColorChange,
  onNotify,
  onEdit,
  onDelete,
  onClassAction,
  onEventMenu,
}: ClassSectionProps) {
  const id = useId();
  const [color, setColor] = useState(group.color);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const writing = useRef(false);
  const disabled = isSaving || saving;
  const heading = group.key ? group.name : 'Unassigned events';

  async function saveColor() {
    if (disabled || writing.current || color === group.color) return;
    writing.current = true;
    setSaving(true);
    setError(null);
    try {
      await onColorChange(group.name, color);
      onNotify(`Color saved for ${group.name}.`, 'success');
    } catch (cause) {
      const message = errorMessage(cause);
      setError(`Color could not be saved. ${message}`);
      onNotify(
        `Color could not be saved for ${group.name}. ${message}`,
        'error',
      );
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  return (
    <section
      className="class-group"
      data-class-key={group.key}
      aria-labelledby={`${id}-heading`}
    >
      <div className="class-group-header">
        <div className="class-group-name">
          <svg
            className="class-color-swatch"
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <rect
              x="1"
              y="1"
              width="14"
              height="14"
              rx="3"
              fill={group.color}
            />
          </svg>
          <div>
            <h3 id={`${id}-heading`}>{heading}</h3>
            <p>
              {group.events.length}{' '}
              {group.events.length === 1 ? 'event' : 'events'}
            </p>
          </div>
        </div>
        {group.key !== '' && (
          <form
            className="class-color-controls"
            onSubmit={(event) => {
              event.preventDefault();
              void saveColor();
            }}
          >
            <label htmlFor={`${id}-color`}>
              <span>Color for {group.name}</span>
              <input
                id={`${id}-color`}
                name="classColor"
                type="color"
                value={color}
                disabled={disabled}
                onChange={(event) => {
                  setColor(event.currentTarget.value);
                  setError(null);
                }}
              />
            </label>
            <button
              type="submit"
              aria-label={`Save color for ${group.name}`}
              disabled={disabled || color === group.color}
            >
              {saving ? 'Saving…' : 'Save color'}
            </button>
          </form>
        )}
      </div>
      {(group.events.length > 0 || group.key !== '') && (
        <div className="class-group-actions">
          <button
            type="button"
            aria-label={`Clear all events in ${heading}`}
            disabled={disabled || group.events.length === 0}
            onClick={() => onClassAction('clear-events', group)}
          >
            Clear events
          </button>
          {group.key !== '' && (
            <button
              type="button"
              className="class-action-danger"
              aria-label={`Delete class ${group.name}`}
              disabled={disabled}
              onClick={() => onClassAction('delete-class', group)}
            >
              Delete class
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {group.events.length === 0 ? (
        <p className="class-empty">No events in this class.</p>
      ) : (
        <ul className="class-event-list">
          {group.events.map((event) => (
            <li
              className="class-event"
              data-event-id={event.id}
              key={event.id}
              title="Right-click for more actions"
              onContextMenu={(mouseEvent) => onEventMenu(event, mouseEvent)}
            >
              <time dateTime={event.date}>
                {dateFormatter.format(fromIsoDate(event.date))}
              </time>
              <div>
                <strong>{event.title}</strong>
                <span>
                  {[event.time || 'All day', repeatLabel(event)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {event.details && (
                  <span className="class-event-note">{event.details}</span>
                )}
              </div>
              <div className="class-event-actions">
                <button
                  type="button"
                  aria-label={`Edit ${event.title}`}
                  aria-keyshortcuts="Shift+F10"
                  disabled={disabled}
                  onClick={() => onEdit(event)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${event.title}`}
                  disabled={disabled}
                  onClick={() => onDelete(event)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ClassesView({
  events,
  classes,
  isSaving,
  onColorChange,
  onNotify,
  onSaveEvent,
  onDeleteEvent,
  onClearClass,
  onDeleteClass,
  onChangeClass,
  onMoveDate,
  onDuplicate,
  onShowInCalendar,
}: ClassesViewProps) {
  const labels = useLabels();
  const groups = groupClasses(events, classes);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  /** Quick actions finish without a dialog, so failures surface in the status bar. */
  async function quick(action: () => Promise<void>) {
    try {
      await action();
    } catch (cause) {
      onNotify(`Could not update the event. ${errorMessage(cause)}`, 'error');
    }
  }

  function openMenu(
    event: CalendarEvent,
    mouseEvent: ReactMouseEvent<HTMLElement>,
  ) {
    mouseEvent.preventDefault();
    if (isSaving) return;
    const row = mouseEvent.currentTarget;
    const target =
      mouseEvent.target instanceof Element ? mouseEvent.target : null;
    const returnFocus =
      target?.closest<HTMLButtonElement>('button') ??
      row.querySelector<HTMLButtonElement>('button');
    // The context-menu key reports (0, 0); anchor to the focused control instead.
    let anchor = { x: mouseEvent.clientX, y: mouseEvent.clientY };
    if (anchor.x === 0 && anchor.y === 0) {
      const bounds = (returnFocus ?? row).getBoundingClientRect();
      anchor = { x: bounds.left, y: bounds.bottom };
    }
    setMenu({ event, anchor, returnFocus });
  }

  function runMenuAction(event: CalendarEvent, action: ClassEventAction) {
    switch (action) {
      case 'edit':
      case 'change-class':
      case 'move-date':
        setDialog({ kind: action, event });
        return;
      case 'postpone-week': {
        const date = toIsoDate(addDays(fromIsoDate(event.date), 7));
        void quick(async () => {
          await onMoveDate(event.id, date);
          onNotify(
            `${event.title} moved to ${dateFormatter.format(fromIsoDate(date))}.`,
            'success',
          );
        });
        return;
      }
      case 'make-all-day':
        void quick(async () => {
          const { id, ...draft } = event;
          await onSaveEvent({ ...draft, time: '' }, id);
          onNotify(`${event.title} is now an all-day event.`, 'success');
        });
        return;
      case 'duplicate':
        void quick(async () => {
          await onDuplicate(event.id);
          onNotify(`Duplicated ${event.title}.`, 'success');
        });
        return;
      case 'show-in-calendar':
        onShowInCalendar(event.date);
        return;
      case 'copy-details':
        void navigator.clipboard.writeText(eventDetails(event)).then(
          () => onNotify('Event details copied.', 'success'),
          () => onNotify('Could not copy to the clipboard.', 'error'),
        );
        return;
      case 'delete':
        void quick(() => onDeleteEvent(event));
        return;
    }
  }

  return (
    <div className="classes-view">
      <h2>{labels.classesHeading}</h2>
      <p className="intro">
        Events grouped by class. Choose a color, then save it to update that
        class’s month-view dots. Right-click an event for quick actions.
      </p>
      {groups.length === 0 ? (
        <p className="class-empty">
          No classes yet. Import a syllabus with a class name, or add a class to
          an event.
        </p>
      ) : (
        groups.map((group) => (
          <ClassSection
            key={`${group.key}:${group.color}`}
            group={group}
            isSaving={isSaving}
            onColorChange={onColorChange}
            onNotify={onNotify}
            onEdit={(event) => setDialog({ kind: 'edit', event })}
            onDelete={(event) => void quick(() => onDeleteEvent(event))}
            onClassAction={(kind, target) => setDialog({ kind, group: target })}
            onEventMenu={openMenu}
          />
        ))
      )}
      {menu && (
        <EventContextMenu
          event={menu.event}
          anchor={menu.anchor}
          returnFocus={menu.returnFocus}
          disabled={isSaving}
          onAction={(action) => runMenuAction(menu.event, action)}
          onClose={closeMenu}
        />
      )}
      {dialog?.kind === 'edit' && (
        <EventEditDialog
          event={dialog.event}
          isSaving={isSaving}
          onSave={async (draft, id) => {
            await onSaveEvent(draft, id);
            onNotify('Event saved.', 'success');
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'change-class' && (
        <ChangeClassDialog
          event={dialog.event}
          groups={groups}
          isSaving={isSaving}
          onConfirm={async (name) => {
            await onChangeClass(dialog.event.id, name);
            onNotify(
              `${dialog.event.title} moved to ${name || 'Unassigned events'}.`,
              'success',
            );
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'move-date' && (
        <MoveDateDialog
          event={dialog.event}
          isSaving={isSaving}
          onConfirm={async (date) => {
            await onMoveDate(dialog.event.id, date);
            onNotify(
              `${dialog.event.title} moved to ${dateFormatter.format(fromIsoDate(date))}.`,
              'success',
            );
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {(dialog?.kind === 'clear-events' || dialog?.kind === 'delete-class') && (
        <ClassDeleteDialog
          className={dialog.group.key ? dialog.group.name : ''}
          eventCount={dialog.group.events.length}
          action={dialog.kind}
          deleteMode="delete-events"
          isSaving={isSaving}
          onConfirm={() =>
            dialog.kind === 'clear-events'
              ? onClearClass(dialog.group.key ? dialog.group.name : '')
              : onDeleteClass(dialog.group.name)
          }
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
