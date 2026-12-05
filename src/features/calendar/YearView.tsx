import { fromIsoDate } from '../../domain/dates';
import { countEventsInMonth } from '../../domain/recurrence';
import type { CalendarEvent } from '../../domain/types';

const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'long' });

interface YearViewProps {
  date: Date;
  selected: string;
  today: string;
  events: readonly CalendarEvent[];
  disabled: boolean;
  onSelectMonth: (month: number) => void;
}

export function YearView({
  date,
  selected,
  today,
  events,
  disabled,
  onSelectMonth,
}: YearViewProps) {
  const year = date.getFullYear();
  const selectedDate = fromIsoDate(selected);
  const todayDate = fromIsoDate(today);

  return (
    <div className="year-view" role="group" aria-label={`Months in ${year}`}>
      {Array.from({ length: 12 }, (_, month) => {
        const monthDate = new Date(year, month, 1, 12);
        const name = monthFormatter.format(monthDate);
        const count = countEventsInMonth(events, year, month);
        const isCurrent =
          todayDate.getFullYear() === year && todayDate.getMonth() === month;
        const isSelected =
          selectedDate.getFullYear() === year &&
          selectedDate.getMonth() === month;
        const summary = `${count} ${count === 1 ? 'event' : 'events'}`;

        return (
          <button
            type="button"
            className={`year-month${isSelected ? ' year-month-selected' : ''}`}
            key={month}
            aria-label={`${name} ${year}, ${summary}`}
            aria-current={isCurrent ? 'date' : undefined}
            disabled={disabled}
            onClick={() => onSelectMonth(month)}
          >
            <strong>{name}</strong>
            <span>{count ? summary : 'No events'}</span>
            {isCurrent && <span className="year-current">This month</span>}
          </button>
        );
      })}
    </div>
  );
}
