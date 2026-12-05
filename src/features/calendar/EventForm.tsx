import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MAX_DETAILS_LENGTH } from '../../domain/events';
import { isRepeatFrequency, REPEAT_OPTIONS } from '../../domain/recurrence';
import type {
  CalendarEvent,
  EventDraft,
  RepeatFrequency,
} from '../../domain/types';
import { useLabels } from '../../hooks/useLabels';

interface EventFormProps {
  selectedDate: string;
  event: CalendarEvent | null;
  isSaving: boolean;
  onSave: (draft: EventDraft, id?: string) => Promise<void>;
  onCancel: () => void;
  /** Unsaved field values restored from before the popup closed. */
  initialDraft?: EventDraft;
  onDraftChange?: (draft: EventDraft) => void;
}

/** Every field as the plain text its control holds. */
interface FormFields {
  title: string;
  date: string;
  time: string;
  course: string;
  details: string;
  frequency: RepeatFrequency | 'none';
  until: string;
}

function toFields(draft: EventDraft): FormFields {
  return {
    title: draft.title,
    date: draft.date,
    time: draft.time,
    course: draft.course,
    details: draft.details ?? '',
    frequency: draft.repeat?.frequency ?? 'none',
    until: draft.repeat?.until ?? '',
  };
}

/** Unused optional parts are left out, matching how events are stored. */
function toDraft(fields: FormFields): EventDraft {
  return {
    title: fields.title,
    date: fields.date,
    time: fields.time,
    course: fields.course,
    ...(fields.details.trim() ? { details: fields.details } : {}),
    ...(fields.frequency !== 'none'
      ? {
          repeat: {
            frequency: fields.frequency,
            ...(fields.until ? { until: fields.until } : {}),
          },
        }
      : {}),
  };
}

export function EventForm({
  selectedDate,
  event,
  isSaving,
  onSave,
  onCancel,
  initialDraft,
  onDraftChange,
}: EventFormProps) {
  const labels = useLabels();
  const fieldId = useId();
  const titleInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<FormFields>(() =>
    toFields(
      initialDraft ??
        event ?? { title: '', date: selectedDate, time: '', course: '' },
    ),
  );
  const repeats = fields.frequency !== 'none';

  useEffect(() => {
    if (event) titleInput.current?.focus();
  }, [event]);

  function updateField<Field extends keyof FormFields>(
    field: Field,
    value: FormFields[Field],
  ) {
    const next = { ...fields, [field]: value };
    setFields(next);
    onDraftChange?.(toDraft(next));
    setError(null);
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSaving || submitting.current) return;
    submitting.current = true;
    setError(null);

    try {
      await onSave(toDraft(fields), event?.id);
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
          value={fields.title}
          placeholder="Assignment, exam, coffee…"
          disabled={isSaving}
          onChange={(change) => updateField('title', change.target.value)}
        />
      </label>
      <div className="pair">
        <label htmlFor={`${fieldId}-date`}>
          {repeats ? 'Starts on' : 'Date'}
          <input
            id={`${fieldId}-date`}
            name="date"
            type="date"
            required
            min="1900-01-01"
            max="2200-12-31"
            value={fields.date}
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
            value={fields.time}
            disabled={isSaving}
            onChange={(change) => updateField('time', change.target.value)}
          />
        </label>
      </div>
      <div className="pair">
        <label htmlFor={`${fieldId}-course`}>
          {labels.eventCourse}
          <input
            id={`${fieldId}-course`}
            name="course"
            maxLength={80}
            value={fields.course}
            placeholder="e.g. Biology"
            disabled={isSaving}
            onChange={(change) => updateField('course', change.target.value)}
          />
        </label>
        <label htmlFor={`${fieldId}-repeat`}>
          Repeat
          <select
            id={`${fieldId}-repeat`}
            name="repeat"
            value={fields.frequency}
            disabled={isSaving}
            onChange={(change) => {
              const value = change.target.value;
              updateField(
                'frequency',
                isRepeatFrequency(value) ? value : 'none',
              );
            }}
          >
            <option value="none">Never</option>
            {REPEAT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.short}
              </option>
            ))}
          </select>
        </label>
      </div>
      {repeats && (
        <label htmlFor={`${fieldId}-until`}>
          Repeat until (optional)
          <input
            id={`${fieldId}-until`}
            name="repeatUntil"
            type="date"
            min={fields.date || '1900-01-01'}
            max="2200-12-31"
            value={fields.until}
            disabled={isSaving}
            onChange={(change) => updateField('until', change.target.value)}
          />
        </label>
      )}
      <label htmlFor={`${fieldId}-details`}>
        <span className="details-label">Details (optional)</span>
        <textarea
          id={`${fieldId}-details`}
          name="details"
          rows={1}
          maxLength={MAX_DETAILS_LENGTH}
          value={fields.details}
          placeholder="Details (optional): room, chapters…"
          disabled={isSaving}
          onChange={(change) => updateField('details', change.target.value)}
        />
      </label>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="event-form-actions">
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
      </div>
    </form>
  );
}
