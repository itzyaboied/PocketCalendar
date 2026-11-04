import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  defaultClassColor,
  normalizeClassName,
  validateClassDefinition,
} from '../../domain/classes';
import { parseSyllabus } from '../../domain/syllabus';
import type {
  ClassDefinition,
  DateOrder,
  EventDraft,
} from '../../domain/types';
import { readSyllabusFile } from '../../services/syllabus-file';
import { CandidateReview } from './CandidateReview';
import type { ReviewCandidate } from './CandidateReview';

interface ImportViewProps {
  classes: readonly ClassDefinition[];
  isSaving: boolean;
  onImport: (
    drafts: readonly EventDraft[],
    definition: ClassDefinition,
  ) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const MAX_TEXT_LENGTH = 1_500_000;

export function ImportView({
  classes,
  isSaving,
  onImport,
  onNotify,
}: ImportViewProps) {
  const fieldId = useId();
  const [course, setCourse] = useState('');
  const [courseError, setCourseError] = useState<string | null>(null);
  const [colorChoice, setColorChoice] = useState<{
    classKey: string;
    color: string;
  } | null>(null);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [order, setOrder] = useState<DateOrder>('mdy');
  const [text, setText] = useState('');
  const [candidates, setCandidates] = useState<ReviewCandidate[]>([]);
  const [isReading, setIsReading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [scanVersion, setScanVersion] = useState(0);
  const readGeneration = useRef(0);
  const courseInput = useRef<HTMLInputElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const selectedCount = candidates.filter(
    (candidate) => candidate.included,
  ).length;
  const disabled = isSaving || isImporting;
  const classKey = normalizeClassName(course);
  const existingClass = classes.find(
    (definition) => normalizeClassName(definition.name) === classKey,
  );
  const classColor =
    colorChoice?.classKey === classKey
      ? colorChoice.color
      : (existingClass?.color ?? defaultClassColor(course));

  useEffect(() => {
    return () => {
      readGeneration.current += 1;
    };
  }, []);

  useEffect(() => {
    if (scanVersion > 0)
      reviewHeading.current?.scrollIntoView({ block: 'start' });
  }, [scanVersion]);

  function clearReview() {
    setCandidates([]);
  }

  function validateClass(): ClassDefinition | null {
    try {
      const definition = validateClassDefinition({
        name: course,
        color: classColor,
      });
      setCourseError(null);
      return definition;
    } catch {
      setCourseError('Enter a class name before finding or importing dates.');
      courseInput.current?.focus();
      return null;
    }
  }

  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const generation = ++readGeneration.current;
    clearReview();
    setText('');
    setIsReading(true);
    onNotify('Reading syllabus…', 'info');

    try {
      const result = await readSyllabusFile(file);
      if (generation !== readGeneration.current) return;
      setText(result);
      onNotify(
        'Syllabus loaded. Enter a class name, choose its color, then find dates.',
        'info',
      );
    } catch (error) {
      if (generation !== readGeneration.current) return;
      const message =
        error instanceof Error ? error.message : 'The file could not be read.';
      onNotify(`Could not read syllabus: ${message}`, 'error');
    } finally {
      if (generation === readGeneration.current) setIsReading(false);
    }
  }

  function findDates() {
    clearReview();
    if (!validateClass()) return;

    try {
      if (text.length > MAX_TEXT_LENGTH)
        throw new Error('Please paste a shorter schedule.');
      const matches = parseSyllabus(text, Number(year), order);
      setCandidates(
        matches.map((candidate, index) => ({
          ...candidate,
          id: String(index),
          included: true,
        })),
      );

      if (matches.length > 0) {
        setScanVersion((version) => version + 1);
        onNotify(
          `${matches.length} possible events. Edit or uncheck matches before adding.`,
          'info',
        );
      } else {
        onNotify(
          'No explicit dates found. Try October 28, 10/28, or 2026-10-28. Image-only PDFs need OCR.',
          'info',
        );
      }
    } catch (error) {
      onNotify(
        error instanceof Error ? error.message : 'Dates could not be found.',
        'error',
      );
    }
  }

  function updateCandidate(
    id: string,
    patch: Partial<Pick<ReviewCandidate, 'included' | 'date' | 'title'>>,
  ) {
    setCandidates((current) =>
      current.map((candidate) =>
        candidate.id === id ? { ...candidate, ...patch } : candidate,
      ),
    );
  }

  async function importSelected() {
    if (disabled) return;
    const definition = validateClass();
    if (!definition) return;
    const selected = candidates.filter((candidate) => candidate.included);
    if (selected.length === 0) {
      onNotify('Select at least one event to import.', 'error');
      return;
    }

    setIsImporting(true);

    try {
      await onImport(
        selected.map((candidate) => ({
          title: candidate.title,
          date: candidate.date,
          time: '',
          course: definition.name,
        })),
        definition,
      );
      setColorChoice(null);
      clearReview();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'The selected events could not be saved.';
      onNotify(`Nothing imported. ${message}`, 'error');
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <>
      <form
        className="import-form"
        onSubmit={(event) => {
          event.preventDefault();
          findDates();
        }}
      >
        <h2>Import syllabus dates</h2>
        <p className="intro">
          Upload a text-based PDF or TXT file, or paste the schedule below.
          Everything is processed on this device. No AI, account, or uploads to
          a server.
        </p>
        <div className="pair import-settings">
          <div className="import-class-name">
            <div className="import-class-label">
              <label htmlFor={`${fieldId}-course`}>Class name</label>
              <span aria-hidden="true">(required)</span>
            </div>
            <input
              ref={courseInput}
              id={`${fieldId}-course`}
              name="course"
              value={course}
              required
              pattern=".*\S.*"
              maxLength={80}
              placeholder="e.g. History 202"
              disabled={disabled}
              aria-invalid={courseError ? true : undefined}
              aria-describedby={
                courseError ? `${fieldId}-course-error` : undefined
              }
              onBlur={(event) => {
                if (event.currentTarget.matches(':user-invalid')) {
                  setCourseError(
                    'Enter a class name before finding or importing dates.',
                  );
                }
              }}
              onInvalid={(event) => {
                event.preventDefault();
                setCourseError(
                  'Enter a class name before finding or importing dates.',
                );
                event.currentTarget.focus();
              }}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setCourse(value);
                if (value.trim()) setCourseError(null);
                clearReview();
              }}
            />
            {courseError && (
              <p
                className="field-error"
                id={`${fieldId}-course-error`}
                role="alert"
              >
                {courseError}
              </p>
            )}
          </div>
          <label className="import-class-color" htmlFor={`${fieldId}-color`}>
            Class color
            <input
              id={`${fieldId}-color`}
              name="classColor"
              type="color"
              value={classColor}
              disabled={disabled || !course.trim()}
              onChange={(event) => {
                setColorChoice({ classKey, color: event.currentTarget.value });
              }}
            />
          </label>
          <label htmlFor={`${fieldId}-year`}>
            Year for dates without a year
            <input
              id={`${fieldId}-year`}
              name="year"
              type="number"
              value={year}
              min={1900}
              max={2200}
              step={1}
              disabled={disabled}
              onChange={(event) => {
                setYear(event.currentTarget.value);
                clearReview();
              }}
            />
          </label>
          <label htmlFor={`${fieldId}-order`}>
            Numeric dates
            <select
              id={`${fieldId}-order`}
              name="dateOrder"
              value={order}
              disabled={disabled}
              onChange={(event) => {
                setOrder(event.currentTarget.value === 'dmy' ? 'dmy' : 'mdy');
                clearReview();
              }}
            >
              <option value="mdy">Month / day</option>
              <option value="dmy">Day / month</option>
            </select>
          </label>
        </div>
        <label className="file-label" htmlFor={`${fieldId}-file`}>
          Choose syllabus
          <input
            id={`${fieldId}-file`}
            name="syllabusFile"
            type="file"
            accept=".pdf,.txt,text/plain,application/pdf"
            disabled={disabled}
            aria-describedby={`${fieldId}-file-hint`}
            onChange={(event) => void loadFile(event)}
          />
        </label>
        <p className="hint" id={`${fieldId}-file-hint`}>
          Up to 20 MB and 150 PDF pages. Image-only scans require OCR outside
          this app.
        </p>
        <label htmlFor={`${fieldId}-text`}>
          Or paste syllabus text
          <textarea
            id={`${fieldId}-text`}
            name="syllabusText"
            value={text}
            rows={5}
            maxLength={MAX_TEXT_LENGTH}
            placeholder={
              'Oct 28 — Midterm exam\nNovember 12: Research paper due'
            }
            disabled={disabled || isReading}
            onChange={(event) => {
              setText(event.currentTarget.value);
              clearReview();
            }}
          />
        </label>
        <button
          type="submit"
          className="primary"
          disabled={disabled || isReading}
        >
          {isReading ? 'Reading syllabus…' : 'Find dates'}
        </button>
        <p className="hint">
          Finds explicit dates, not recurring classes or relative deadlines.
          Review each match. For a term spanning New Year, adjust January–May
          dates as needed.
        </p>
      </form>
      {candidates.length > 0 && (
        <section
          className="import-review"
          aria-labelledby={`${fieldId}-review-heading`}
        >
          <h3 id={`${fieldId}-review-heading`} ref={reviewHeading}>
            Review {candidates.length} possible{' '}
            {candidates.length === 1 ? 'event' : 'events'}
          </h3>
          <CandidateReview
            candidates={candidates}
            disabled={disabled}
            onChange={updateCandidate}
            onSelectAll={(included) =>
              setCandidates((current) =>
                current.map((candidate) => ({
                  ...candidate,
                  included,
                })),
              )
            }
          />
          <button
            type="button"
            className="primary add-import"
            disabled={disabled || selectedCount === 0}
            onClick={() => void importSelected()}
          >
            {isImporting ? 'Adding events…' : 'Add selected events'}
          </button>
          {selectedCount === 0 && (
            <p className="hint">Select at least one event to import.</p>
          )}
        </section>
      )}
    </>
  );
}
