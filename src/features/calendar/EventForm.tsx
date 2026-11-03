import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { CalendarEvent, EventDraft } from '../../domain/types';

interface EventFormProps {
  selectedDate: string;
  event: CalendarEvent | null;
  isSaving: boolean;
  onSave: (draft: EventDraft, id?: string) => Promise<void>;
  onCancel: () => void;
}

export function EventForm({
  selectedDate,
  event,
  isSaving,
  onSave,
  onCancel,
}: EventFormProps) {
  const fieldId = useId();
  const titleInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<EventDraft>(() => ({
    title: event?.title ?? '',
    date: event?.date ?? selectedDate,
    time: event?.time ?? '',
    course: event?.course ?? '',
  }));

  useEffect(() => {
    if (event) titleInput.current?.focus();
  }, [event]);

  function updateField(field: keyof EventDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSaving || submitting.current) return;
    submitting.current = true;
    setError(null);

    try {
      await onSave(draft, event?.id);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not save the event. Please try again.',
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <form
      className="event-form"
      aria-labelledby={`${fieldId}-heading`}
      aria-busy={isSaving}
      onSubmit={(formEvent) => void submit(formEvent)}
    >
      <h3 id={`${fieldId}-heading`}>{event ? 'Edit event' : 'Add an event'}</h3>
      <label htmlFor={`${fieldId}-title`}>
        Title
        <input
          ref={titleInput}
          id={`${fieldId}-title`}
          name="title"
          required
          maxLength={180}
          value={draft.title}
          placeholder="Assignment, exam, coffee…"
          disabled={isSaving}
          onChange={(change) => updateField('title', change.target.value)}
        />
      </label>
      <div className="pair">
        <label htmlFor={`${fieldId}-date`}>
          Date
          <input
            id={`${fieldId}-date`}
            name="date"
            type="date"
            required
            min="1900-01-01"
            max="2200-12-31"
            value={draft.date}
            disabled={isSaving}
            onChange={(change) => updateField('date', change.target.value)}
          />
        </label>
        <label htmlFor={`${fieldId}-time`}>
          Time (optional)
          <input
            id={`${fieldId}-time`}
            name="time"
            type="time"
            value={draft.time}
            disabled={isSaving}
            onChange={(change) => updateField('time', change.target.value)}
          />
        </label>
      </div>
      <label htmlFor={`${fieldId}-course`}>
        Class or category
        <input
          id={`${fieldId}-course`}
          name="course"
          maxLength={80}
          value={draft.course}
          placeholder="e.g. Biology 101"
          disabled={isSaving}
          onChange={(change) => updateField('course', change.target.value)}
        />
      </label>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" type="submit" disabled={isSaving}>
        {isSaving ? 'Saving…' : 'Save event'}
      </button>
      {event && (
        <button
          className="cancel-edit"
          type="button"
          disabled={isSaving}
          onClick={onCancel}
        >
          Cancel edit
        </button>
      )}
    </form>
  );
}
