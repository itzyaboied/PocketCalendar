import {
  formatCalendarPeriod,
  moveCalendarDate,
} from '../../domain/calendar-view';
import type { CalendarMode } from '../../domain/calendar-view';
import { toIsoDate, validDate } from '../../domain/dates';

const modes: { value: CalendarMode; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

interface CalendarToolbarProps {
  date: Date;
  mode: CalendarMode;
  headingId: string;
  disabled: boolean;
  onModeChange: (mode: CalendarMode) => void;
  onNavigate: (date: Date) => void;
}

export function CalendarToolbar({
  date,
  mode,
  headingId,
  disabled,
  onModeChange,
  onNavigate,
}: CalendarToolbarProps) {
  return (
    <div className="calendar-toolbar">
      <h2 id={headingId}>{formatCalendarPeriod(date, mode)}</h2>
      <div
        className="calendar-view-switch"
        role="group"
        aria-label="Calendar view"
      >
        {modes.map(({ value, label }) => (
          <button
            type="button"
            key={value}
            aria-pressed={mode === value}
            disabled={disabled}
            onClick={() => onModeChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="calendar-period-navigation">
        {[-1, 1].map((offset) => {
          const target = moveCalendarDate(date, mode, offset);
          return (
            <button
              type="button"
              key={offset}
              aria-label={`${offset < 0 ? 'Previous' : 'Next'} ${mode}`}
              disabled={disabled || !validDate(toIsoDate(target))}
              onClick={() => onNavigate(target)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d={offset < 0 ? 'm12 5-5 5 5 5' : 'm8 5 5 5-5 5'} />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}
