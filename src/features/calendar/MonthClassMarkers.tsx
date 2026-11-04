import { normalizeClassName } from '../../domain/classes';
import type { ClassDefinition } from '../../domain/types';

interface MonthClassMarkersProps {
  classes: readonly ClassDefinition[];
}

// A rounded perimeter keeps every marker inside a date cell, away from its
// numeral. The path starts at bottom-center so a single class is a familiar dot.
const perimeter =
  'M50 88 H22 Q10 88 10 76 V24 Q10 12 22 12 H78 Q90 12 90 24 V76 Q90 88 78 88 Z';
const HALO_THRESHOLD = 12;

export function MonthClassMarkers({ classes }: MonthClassMarkersProps) {
  if (classes.length === 0) return null;
  const halo = classes.length >= HALO_THRESHOLD;
  const spacing = 100 / (halo ? classes.length : HALO_THRESHOLD);
  const dashLength = halo ? spacing * 0.72 : 0.01;

  return (
    <svg
      className="month-class-markers"
      data-marker-mode={halo ? 'halo' : 'dots'}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {classes.map((course, index) => {
        // Sparse classes spread symmetrically from the bottom. At density,
        // short colored segments fill the whole perimeter as an inner halo.
        const position = halo
          ? index * spacing
          : (index - (classes.length - 1) / 2) * spacing;
        const dashOffset = -((position + 100) % 100);
        const pathProps = {
          d: perimeter,
          pathLength: 100,
          strokeDasharray: `${dashLength} ${100 - dashLength}`,
          strokeDashoffset: dashOffset,
          strokeLinecap: 'round' as const,
          vectorEffect: 'non-scaling-stroke',
          fill: 'none',
        };

        return (
          <g
            className="class-marker"
            data-class-key={normalizeClassName(course.name)}
            data-class-name={course.name}
            key={normalizeClassName(course.name)}
          >
            <path
              {...pathProps}
              className="class-marker-outline"
              strokeWidth={4.25}
            />
            <path {...pathProps} stroke={course.color} strokeWidth={3} />
          </g>
        );
      })}
    </svg>
  );
}
