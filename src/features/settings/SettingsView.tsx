import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  DEFAULT_LABELS,
  LABEL_FIELDS,
  LABEL_GROUPS,
  LABEL_PRESETS,
  resolveLabels,
  validateLabelDraft,
} from '../../domain/labels';
import type {
  LabelErrors,
  LabelKey,
  LabelOverrides,
  Labels,
} from '../../domain/labels';
import { errorMessage } from '../../services/errors';

interface SettingsViewProps {
  overrides: LabelOverrides;
  onSave: (overrides: LabelOverrides) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

function sameLabels(left: Labels, right: Labels): boolean {
  return LABEL_FIELDS.every((field) => left[field.key] === right[field.key]);
}

export function SettingsView({
  overrides,
  onSave,
  onNotify,
}: SettingsViewProps) {
  const id = useId();
  const saved = resolveLabels(overrides);
  const [draft, setDraft] = useState<Labels>(saved);
  const [errors, setErrors] = useState<LabelErrors>({});
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const changed = !sameLabels(draft, saved);
  const activePreset = LABEL_PRESETS.find((preset) =>
    sameLabels(draft, resolveLabels(preset.labels)),
  );

  function update(key: LabelKey, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (writing.current) return;
    const result = validateLabelDraft(draft);
    if (Object.keys(result.errors).length > 0) {
      setErrors(result.errors);
      const first = LABEL_FIELDS.find((field) => result.errors[field.key]);
      if (first) document.getElementById(`${id}-${first.key}`)?.focus();
      return;
    }
    writing.current = true;
    setSaving(true);
    try {
      await onSave(result.overrides);
      // Show the cleaned names, with blanks filled back in by their defaults.
      setDraft(resolveLabels(result.overrides));
      onNotify('Names saved.', 'success');
    } catch (cause) {
      onNotify(`Names could not be saved. ${errorMessage(cause)}`, 'error');
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  return (
    <form
      className="settings-view"
      aria-labelledby={`${id}-heading`}
      onSubmit={(formEvent) => void submit(formEvent)}
    >
      <h2 id={`${id}-heading`}>Settings</h2>
      <p className="intro">
        Rename pages and labels so Pocket Calendar fits what you plan. Leave a
        field blank to use its original name.
      </p>

      <div
        className="settings-presets"
        role="group"
        aria-labelledby={`${id}-presets`}
      >
        <span id={`${id}-presets`}>Start from</span>
        {LABEL_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={activePreset?.id === preset.id}
            disabled={saving}
            onClick={() => {
              setDraft(resolveLabels(preset.labels));
              setErrors({});
            }}
          >
            {preset.name}
          </button>
        ))}
      </div>

      {LABEL_GROUPS.map((group) => (
        <fieldset className="settings-group" key={group.id}>
          <legend>{group.name}</legend>
          {LABEL_FIELDS.filter((field) => field.group === group.id).map(
            (field) => {
              const inputId = `${id}-${field.key}`;
              const error = errors[field.key];
              const isDefault =
                draft[field.key].trim() === '' ||
                draft[field.key] === DEFAULT_LABELS[field.key];
              return (
                <div className="settings-row" key={field.key}>
                  <label htmlFor={inputId}>{field.name}</label>
                  <div className="settings-field">
                    <input
                      id={inputId}
                      name={field.key}
                      value={draft[field.key]}
                      placeholder={field.fallback}
                      maxLength={field.max}
                      autoComplete="off"
                      spellCheck
                      disabled={saving}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${inputId}-error` : undefined}
                      onChange={(change) =>
                        update(field.key, change.currentTarget.value)
                      }
                    />
                    <button
                      type="button"
                      className="settings-reset"
                      aria-label={`Reset ${field.name} to its original name`}
                      title={`Reset to “${field.fallback}”`}
                      disabled={saving || isDefault}
                      onClick={() => update(field.key, field.fallback)}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4.5 9.5a5.5 5.5 0 1 1 1.6 3.9" />
                        <path d="M4 5v4.5h4.5" />
                      </svg>
                    </button>
                  </div>
                  {error && (
                    <p
                      className="field-error"
                      role="alert"
                      id={`${inputId}-error`}
                    >
                      {error}
                    </p>
                  )}
                </div>
              );
            },
          )}
        </fieldset>
      ))}

      <div className="settings-actions">
        <button
          type="button"
          disabled={saving || !changed}
          onClick={() => {
            setDraft(saved);
            setErrors({});
          }}
        >
          Discard changes
        </button>
        <button type="submit" className="primary" disabled={saving || !changed}>
          {saving ? 'Saving…' : 'Save names'}
        </button>
      </div>
    </form>
  );
}
