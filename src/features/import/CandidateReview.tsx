import { useId } from 'react';
import type { SyllabusCandidate } from '../../domain/types';

export interface ReviewCandidate extends SyllabusCandidate {
  id: string;
  included: boolean;
}

interface CandidateReviewProps {
  candidates: readonly ReviewCandidate[];
  disabled: boolean;
  onChange: (
    id: string,
    patch: Partial<Pick<ReviewCandidate, 'included' | 'date' | 'title'>>,
  ) => void;
  onSelectAll: (included: boolean) => void;
}

export function CandidateReview({
  candidates,
  disabled,
  onChange,
  onSelectAll,
}: CandidateReviewProps) {
  const descriptionId = useId();
  const selectedCount = candidates.filter(
    (candidate) => candidate.included,
  ).length;

  return (
    <>
      <div className="review-toolbar">
        <p>
          {selectedCount} of {candidates.length} selected
        </p>
        <div className="review-actions">
          <button
            type="button"
            disabled={disabled || selectedCount === candidates.length}
            onClick={() => onSelectAll(true)}
          >
            Select all
          </button>
          <button
            type="button"
            disabled={disabled || selectedCount === 0}
            onClick={() => onSelectAll(false)}
          >
            Clear selection
          </button>
        </div>
      </div>
      <p className="hint" id={descriptionId}>
        Check each date and title against its source. Imported events are
        all-day events; you can add times afterward.
      </p>
      <div className="candidate-list" aria-describedby={descriptionId}>
        {candidates.map((candidate, index) => {
          const sourceId = `${descriptionId}-${candidate.id}`;

          return (
            <div className="candidate" key={candidate.id}>
              <input
                type="checkbox"
                checked={candidate.included}
                disabled={disabled}
                aria-label={`Include ${candidate.title || `candidate ${index + 1}`}`}
                aria-describedby={sourceId}
                onChange={(event) =>
                  onChange(candidate.id, {
                    included: event.currentTarget.checked,
                  })
                }
              />
              <input
                type="date"
                value={candidate.date}
                min="1900-01-01"
                max="2200-12-31"
                disabled={disabled}
                aria-label={`Date for candidate ${index + 1}`}
                aria-describedby={sourceId}
                onChange={(event) =>
                  onChange(candidate.id, { date: event.currentTarget.value })
                }
              />
              <input
                type="text"
                value={candidate.title}
                maxLength={180}
                disabled={disabled}
                aria-label={`Event title ${index + 1}`}
                aria-describedby={sourceId}
                onChange={(event) =>
                  onChange(candidate.id, { title: event.currentTarget.value })
                }
              />
              <small id={sourceId}>
                {candidate.source} — {candidate.review}
              </small>
            </div>
          );
        })}
      </div>
    </>
  );
}
