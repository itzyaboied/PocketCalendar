import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { parseCalendarBackup } from '../../domain/backup';
import type { CalendarEvent, ClassDefinition } from '../../domain/types';
import { downloadBackup } from '../../services/download';
import { useLabels } from '../../hooks/useLabels';

interface BackupViewProps {
  events: readonly CalendarEvent[];
  classes: readonly ClassDefinition[];
  isSaving: boolean;
  onRestore: (
    events: readonly CalendarEvent[],
    classes?: readonly ClassDefinition[],
  ) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const MAX_BACKUP_SIZE = 5 * 1024 * 1024;

export function BackupView({
  events,
  classes,
  isSaving,
  onRestore,
  onNotify,
}: BackupViewProps) {
  const labels = useLabels();
  const fieldId = useId();
  const [isRestoring, setIsRestoring] = useState(false);
  const restoreGeneration = useRef(0);
  const disabled = isSaving || isRestoring;

  useEffect(() => {
    return () => {
      restoreGeneration.current += 1;
    };
  }, []);

  function exportBackup() {
    try {
      downloadBackup(events, classes);
      onNotify('Backup download started.', 'success');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'The backup could not be downloaded.';
      onNotify(`Could not export: ${message}`, 'error');
    }
  }

  async function restoreBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || disabled) return;

    const generation = ++restoreGeneration.current;
    setIsRestoring(true);
    onNotify('Reading backup…', 'info');

    try {
      if (file.size > MAX_BACKUP_SIZE)
        throw new Error('Backup is too large. Please use a file up to 5 MB.');
      const text = await file.text();
      if (generation !== restoreGeneration.current) return;
      const backup = parseCalendarBackup(text);
      await onRestore(backup.events, backup.classes);
    } catch (error) {
      if (generation !== restoreGeneration.current) return;
      const message =
        error instanceof Error
          ? error.message
          : 'The backup could not be restored.';
      onNotify(`Could not restore: ${message}`, 'error');
    } finally {
      if (generation === restoreGeneration.current) setIsRestoring(false);
    }
  }

  return (
    <>
      <h2>{labels.backupHeading}</h2>
      <p className="intro">
        Events are saved in this Chrome profile. Export a backup before removing
        the extension or moving to another computer.
      </p>
      <button
        type="button"
        className="primary"
        disabled={disabled}
        onClick={exportBackup}
      >
        Download JSON backup
      </button>
      <label className="file-label" htmlFor={`${fieldId}-restore`}>
        {isRestoring ? 'Restoring backup…' : 'Restore JSON backup'}
        <input
          id={`${fieldId}-restore`}
          type="file"
          accept=".json,application/json"
          disabled={disabled}
          aria-describedby={`${fieldId}-restore-hint`}
          onChange={(event) => void restoreBackup(event)}
        />
      </label>
      <p className="hint" id={`${fieldId}-restore-hint`}>
        Restore merges events and class colors, keeps existing class colors, and
        skips exact duplicates. Choose a Pocket Calendar JSON backup up to 5 MB.
      </p>
      <p>
        PDFs and syllabus text are not saved. Imported events stay until you
        delete them.
      </p>
    </>
  );
}
