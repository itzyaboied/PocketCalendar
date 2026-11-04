import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  defaultClassColor,
  normalizeClassName,
  validateClassDefinition,
} from '../../domain/classes';
import type { ClassGroup } from '../../domain/classes';
import { validDate } from '../../domain/dates';
import type { CalendarEvent, EventDraft } from '../../domain/types';
import { errorMessage } from '../../services/errors';
import { EventForm } from '../calendar/EventForm';

interface ModalShellProps {
  title: string;
  description: string;
  busy: boolean;
  className?: string;
  onClose: () => void;
  children: (close: () => void) => ReactNode;
}

function ModalShell({
  title,
  description,
  busy,
  className = '',
  onClose,
  children,
}: ModalShellProps) {
  const id = useId();
  // State (not a ref) so the close callback handed to children is render-safe.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);

  useLayoutEffect(() => {
    if (dialog && !dialog.open) dialog.showModal();
  }, [dialog]);

  function close() {
    dialog?.close();
  }

  return (
    <dialog
      className={`class-action-dialog ${className}`}
      ref={setDialog}
      aria-labelledby={`${id}-heading`}
      aria-describedby={`${id}-description${busy ? ` ${id}-saving` : ''}`}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={(event) => {
        event.currentTarget.returnValue = '';
        onClose();
      }}
    >
      <h2 id={`${id}-heading`}>{title}</h2>
      <p className="class-dialog-description" id={`${id}-description`}>
        {description}
      </p>
      {children(close)}
      <p
        className="class-dialog-progress"
        id={`${id}-saving`}
        aria-hidden={!busy}
      >
        Saving changes. Please wait.
      </p>
    </dialog>
  );
}

function useDialogAction(isSaving: boolean) {
  const writing = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, close: () => void) {
    if (isSaving || writing.current) return;
    writing.current = true;
    setPending(true);
    setError(null);
    try {
      await action();
      close();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      writing.current = false;
      setPending(false);
    }
  }

  return {
    busy: isSaving || pending,
    error,
    clearError: () => setError(null),
    run,
  };
}

interface EventEditDialogProps {
  event: CalendarEvent;
  isSaving: boolean;
  onSave: (draft: EventDraft, id?: string) => Promise<void>;
  onClose: () => void;
}

export function EventEditDialog({
  event,
  isSaving,
  onSave,
  onClose,
}: EventEditDialogProps) {
  const [pending, setPending] = useState(false);
  const busy = isSaving || pending;

  return (
    <ModalShell
      title="Edit event"
      description={event.title}
      busy={busy}
      className="class-edit-dialog"
      onClose={onClose}
    >
      {(close) => (
        <EventForm
          selectedDate={event.date}
          event={event}
          isSaving={busy}
          onCancel={close}
          onSave={async (draft, id) => {
            setPending(true);
            try {
              await onSave(draft, id);
              close();
            } finally {
              setPending(false);
            }
          }}
        />
      )}
    </ModalShell>
  );
}

interface ChangeClassDialogProps {
  event: CalendarEvent;
  groups: readonly ClassGroup[];
  isSaving: boolean;
  onConfirm: (className: string) => Promise<void>;
  onClose: () => void;
}

export function ChangeClassDialog({
  event,
  groups,
  isSaving,
  onConfirm,
  onClose,
}: ChangeClassDialogProps) {
  const id = useId();
  const currentKey = normalizeClassName(event.course);
  const [destination, setDestination] = useState(
    currentKey ? `class:${currentKey}` : 'unassigned',
  );
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const action = useDialogAction(isSaving);

  function targetName(): string {
    if (destination === 'unassigned') return '';
    if (destination === 'new-class') {
      return validateClassDefinition({
        name: newName,
        color: defaultClassColor(newName),
      }).name;
    }
    const group = groups.find(
      (candidate) => `class:${candidate.key}` === destination,
    );
    if (!group) throw new Error('Choose a destination class.');
    return group.name;
  }

  async function submit(
    formEvent: FormEvent<HTMLFormElement>,
    close: () => void,
  ) {
    formEvent.preventDefault();
    let name: string;
    try {
      name = targetName();
      setNameError(null);
    } catch (cause) {
      setNameError(errorMessage(cause));
      return;
    }
    await action.run(() => onConfirm(name), close);
  }

  return (
    <ModalShell
      title="Change class"
      description={event.title}
      busy={action.busy}
      onClose={onClose}
    >
      {(close) => (
        <form onSubmit={(formEvent) => void submit(formEvent, close)}>
          <label htmlFor={`${id}-destination`}>
            Destination class
            <select
              autoFocus
              id={`${id}-destination`}
              name="destinationClass"
              value={destination}
              disabled={action.busy}
              onChange={(change) => {
                setDestination(change.currentTarget.value);
                setNameError(null);
                action.clearError();
              }}
            >
              <option value="unassigned">Unassigned events</option>
              {groups
                .filter((group) => group.key)
                .map((group) => (
                  <option key={group.key} value={`class:${group.key}`}>
                    {group.name}
                  </option>
                ))}
              <option value="new-class">New class…</option>
            </select>
          </label>
          {destination === 'new-class' && (
            <label htmlFor={`${id}-new-name`}>
              New class name
              <input
                autoFocus
                id={`${id}-new-name`}
                name="newClassName"
                value={newName}
                required
                pattern=".*\S.*"
                maxLength={80}
                disabled={action.busy}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? `${id}-name-error` : undefined}
                onInvalid={(invalid) => {
                  invalid.preventDefault();
                  setNameError(
                    'Enter a class name between 1 and 80 characters.',
                  );
                  invalid.currentTarget.focus();
                }}
                onChange={(change) => {
                  setNewName(change.currentTarget.value);
                  setNameError(null);
                  action.clearError();
                }}
              />
            </label>
          )}
          {nameError && (
            <p className="field-error" role="alert" id={`${id}-name-error`}>
              {nameError}
            </p>
          )}
          {action.error && (
            <p className="field-error" role="alert">
              {action.error}
            </p>
          )}
          <div className="class-dialog-actions">
            <button type="button" disabled={action.busy} onClick={close}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={action.busy}>
              {action.busy ? 'Moving…' : 'Move event'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

interface MoveDateDialogProps {
  event: CalendarEvent;
  isSaving: boolean;
  onConfirm: (date: string) => Promise<void>;
  onClose: () => void;
}

export function MoveDateDialog({
  event,
  isSaving,
  onConfirm,
  onClose,
}: MoveDateDialogProps) {
  const id = useId();
  const [date, setDate] = useState(event.date);
  const [dateError, setDateError] = useState<string | null>(null);
  const action = useDialogAction(isSaving);

  async function submit(
    formEvent: FormEvent<HTMLFormElement>,
    close: () => void,
  ) {
    formEvent.preventDefault();
    if (!validDate(date)) {
      setDateError('Choose a valid date between 1900 and 2200.');
      return;
    }
    setDateError(null);
    await action.run(() => onConfirm(date), close);
  }

  return (
    <ModalShell
      title="Move to date"
      description={event.title}
      busy={action.busy}
      onClose={onClose}
    >
      {(close) => (
        <form onSubmit={(formEvent) => void submit(formEvent, close)}>
          <label htmlFor={`${id}-date`}>
            New date
            <input
              autoFocus
              id={`${id}-date`}
              name="newDate"
              type="date"
              value={date}
              required
              min="1900-01-01"
              max="2200-12-31"
              disabled={action.busy}
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? `${id}-date-error` : undefined}
              onInvalid={(invalid) => {
                invalid.preventDefault();
                setDateError('Choose a valid date between 1900 and 2200.');
                invalid.currentTarget.focus();
              }}
              onChange={(change) => {
                setDate(change.currentTarget.value);
                setDateError(null);
                action.clearError();
              }}
            />
          </label>
          {dateError && (
            <p className="field-error" role="alert" id={`${id}-date-error`}>
              {dateError}
            </p>
          )}
          {action.error && (
            <p className="field-error" role="alert">
              {action.error}
            </p>
          )}
          <div className="class-dialog-actions">
            <button type="button" disabled={action.busy} onClick={close}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={action.busy}>
              {action.busy ? 'Moving…' : 'Move event'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

interface ClassDeleteDialogProps {
  className: string;
  eventCount: number;
  action: 'delete-class' | 'clear-events';
  deleteMode: 'delete-events' | 'unassign-events';
  isSaving: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function ClassDeleteDialog({
  className,
  eventCount,
  action: kind,
  deleteMode,
  isSaving,
  onConfirm,
  onClose,
}: ClassDeleteDialogProps) {
  const action = useDialogAction(isSaving);
  const count = `${eventCount} ${eventCount === 1 ? 'event' : 'events'}`;
  const label = className || 'Unassigned events';
  const description =
    kind === 'clear-events'
      ? `Delete ${count} from ${label}. The class and its color stay available for future events.`
      : deleteMode === 'unassign-events'
        ? `Remove ${label} and its saved color. Its ${count} will move to Unassigned events.`
        : `Remove ${label}, its saved color, and all ${count} in this class.`;

  return (
    <ModalShell
      title={kind === 'clear-events' ? 'Clear class events?' : 'Delete class?'}
      description={description}
      busy={action.busy}
      onClose={onClose}
    >
      {(close) => (
        <form
          onSubmit={(formEvent) => {
            formEvent.preventDefault();
            void action.run(onConfirm, close);
          }}
        >
          {action.error && (
            <p className="field-error" role="alert">
              {action.error}
            </p>
          )}
          <div className="class-dialog-actions">
            <button
              autoFocus
              type="button"
              disabled={action.busy}
              onClick={close}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="class-dialog-destructive"
              disabled={action.busy}
            >
              {action.busy
                ? 'Saving…'
                : kind === 'clear-events'
                  ? 'Clear events'
                  : 'Delete class'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}
