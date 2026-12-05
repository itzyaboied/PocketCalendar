import { occursOn } from './recurrence';
import type { CalendarEvent, ClassDefinition } from './types';

export const CLASS_COLORS = [
  '#284cc2',
  '#a83c72',
  '#147a67',
  '#ad5d12',
  '#7250aa',
  '#b63f41',
  '#39762c',
  '#337895',
] as const;

const UNASSIGNED_COLOR = '#69768d';

export interface ClassGroup extends ClassDefinition {
  key: string;
  events: CalendarEvent[];
}

function displayClassName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Class identity ignores case and incidental spacing without rewriting stored events. */
export function normalizeClassName(name: string): string {
  return displayClassName(name).toLowerCase();
}

export function validateClassDefinition(value: unknown): ClassDefinition {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('name' in value) ||
    typeof value.name !== 'string' ||
    !displayClassName(value.name) ||
    displayClassName(value.name).length > 80
  ) {
    throw new Error('Enter a class name between 1 and 80 characters.');
  }
  if (
    !('color' in value) ||
    typeof value.color !== 'string' ||
    !/^#[\da-f]{6}$/i.test(value.color)
  ) {
    throw new Error('Choose a valid class color.');
  }
  return {
    name: displayClassName(value.name),
    color: value.color.toLowerCase(),
  };
}

/** Invalid metadata blocks writes rather than silently losing existing colors. */
export function parseStoredClasses(value: unknown): ClassDefinition[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20_000) {
    throw new Error('Saved classes have an invalid format.');
  }
  const names = new Set<string>();
  return value.map((entry: unknown) => {
    const definition = validateClassDefinition(entry);
    const key = normalizeClassName(definition.name);
    if (names.has(key))
      throw new Error('Saved classes contain duplicate names.');
    names.add(key);
    return definition;
  });
}

export function defaultClassColor(name: string): string {
  const normalized = normalizeClassName(name);
  if (!normalized) return UNASSIGNED_COLOR;
  let hash = 2166136261;
  for (const character of normalized) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return CLASS_COLORS[hash % CLASS_COLORS.length] ?? CLASS_COLORS[0];
}

export function classColorForName(
  name: string,
  classes: readonly ClassDefinition[],
): string {
  const key = normalizeClassName(name);
  return (
    classes.find((entry) => normalizeClassName(entry.name) === key)?.color ??
    defaultClassColor(name)
  );
}

export function upsertClass(
  classes: readonly ClassDefinition[],
  value: ClassDefinition,
): ClassDefinition[] {
  const definition = validateClassDefinition(value);
  const key = normalizeClassName(definition.name);
  const previous = classes.find(
    (entry) => normalizeClassName(entry.name) === key,
  );
  if (!previous) return [...classes, definition];
  return classes.map((entry) =>
    normalizeClassName(entry.name) === key
      ? { name: entry.name, color: definition.color }
      : entry,
  );
}

/** Restoring a backup adds new classes while preserving colors already chosen here. */
export function mergeClasses(
  existing: readonly ClassDefinition[],
  incoming: readonly ClassDefinition[],
): ClassDefinition[] {
  const classes = [...existing];
  const names = new Set(
    existing.map((entry) => normalizeClassName(entry.name)),
  );
  for (const definition of incoming) {
    const key = normalizeClassName(definition.name);
    if (names.has(key)) continue;
    names.add(key);
    classes.push(definition);
  }
  return classes;
}

function compareGroups(left: ClassGroup, right: ClassGroup): number {
  if (!left.key) return right.key ? 1 : 0;
  if (!right.key) return -1;
  return left.name.localeCompare(right.name);
}

export function groupClasses(
  events: readonly CalendarEvent[],
  classes: readonly ClassDefinition[],
): ClassGroup[] {
  const groups = new Map<string, ClassGroup>(
    classes.map((entry) => [
      normalizeClassName(entry.name),
      { ...entry, key: normalizeClassName(entry.name), events: [] },
    ]),
  );
  for (const event of events) {
    const key = normalizeClassName(event.course);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        name: key ? displayClassName(event.course) : 'Unassigned',
        color: defaultClassColor(event.course),
        events: [],
      };
      groups.set(key, group);
    }
    group.events.push(event);
  }
  return [...groups.values()].sort(compareGroups).map((group) => ({
    ...group,
    events: group.events.sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.time.localeCompare(right.time) ||
        left.title.localeCompare(right.title),
    ),
  }));
}

/** A busy date has one marker per distinct class, not one per event. */
export function getDateClasses(
  events: readonly CalendarEvent[],
  date: string,
  classes: readonly ClassDefinition[],
): ClassDefinition[] {
  const definitions = new Map(
    classes.map((entry) => [normalizeClassName(entry.name), entry]),
  );
  const markers = new Map<string, ClassDefinition>();
  for (const event of events) {
    if (!occursOn(event, date)) continue;
    const key = normalizeClassName(event.course);
    if (markers.has(key)) continue;
    markers.set(
      key,
      definitions.get(key) ?? {
        name: key ? displayClassName(event.course) : '',
        color: defaultClassColor(event.course),
      },
    );
  }
  return [...markers.entries()]
    .sort(([leftKey, left], [rightKey, right]) => {
      if (!leftKey) return rightKey ? 1 : 0;
      if (!rightKey) return -1;
      return left.name.localeCompare(right.name);
    })
    .map(([, definition]) => ({ ...definition }));
}
