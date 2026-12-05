/**
 * User-renamable titles. Only these keys exist; anything else in storage is
 * ignored. Defaults are the original school wording.
 */
export const LABEL_FIELDS = [
  {
    key: 'subtitle',
    group: 'header',
    name: 'Tagline',
    fallback: 'Your semester, at a glance.',
    max: 60,
  },
  {
    key: 'tabCalendar',
    group: 'tabs',
    name: 'Calendar page',
    fallback: 'Calendar',
    max: 20,
  },
  {
    key: 'tabImport',
    group: 'tabs',
    name: 'Import page',
    fallback: 'Import syllabus',
    max: 20,
  },
  {
    key: 'tabBackup',
    group: 'tabs',
    name: 'Backup page',
    fallback: 'Backup',
    max: 20,
  },
  {
    key: 'tabClasses',
    group: 'tabs',
    name: 'Classes page',
    fallback: 'Classes',
    max: 20,
  },
  {
    key: 'importHeading',
    group: 'headings',
    name: 'Import page heading',
    fallback: 'Import syllabus dates',
    max: 40,
  },
  {
    key: 'backupHeading',
    group: 'headings',
    name: 'Backup page heading',
    fallback: 'Back up your calendar',
    max: 40,
  },
  {
    key: 'classesHeading',
    group: 'headings',
    name: 'Classes page heading',
    fallback: 'Your classes',
    max: 40,
  },
  {
    key: 'className',
    group: 'labels',
    name: 'Import name field',
    fallback: 'Class name',
    max: 30,
  },
  {
    key: 'classColor',
    group: 'labels',
    name: 'Import color field',
    fallback: 'Class color',
    max: 30,
  },
  {
    key: 'eventCourse',
    group: 'labels',
    name: 'Event form field',
    fallback: 'Class or category',
    max: 30,
  },
  {
    key: 'changeClass',
    group: 'labels',
    name: 'Move-event action',
    fallback: 'Change class',
    max: 30,
  },
] as const;

export type LabelKey = (typeof LABEL_FIELDS)[number]['key'];
export type Labels = Record<LabelKey, string>;
/** Only names the user changed are stored, so defaults can still evolve. */
export type LabelOverrides = Partial<Labels>;

export const LABEL_GROUPS = [
  { id: 'header', name: 'Header' },
  { id: 'tabs', name: 'Page names' },
  { id: 'headings', name: 'Page headings' },
  { id: 'labels', name: 'Fields and actions' },
] as const;

export const DEFAULT_LABELS = Object.fromEntries(
  LABEL_FIELDS.map((field) => [field.key, field.fallback]),
) as Labels;

const FIELD_BY_KEY = new Map<LabelKey, (typeof LABEL_FIELDS)[number]>(
  LABEL_FIELDS.map((field) => [field.key, field]),
);

export const LABEL_PRESETS: readonly {
  id: string;
  name: string;
  labels: LabelOverrides;
}[] = [
  { id: 'school', name: 'School', labels: {} },
  {
    id: 'work',
    name: 'Work',
    labels: {
      subtitle: 'Your work, at a glance.',
      tabImport: 'Import schedule',
      tabClasses: 'Projects',
      importHeading: 'Import schedule dates',
      classesHeading: 'Your projects',
      className: 'Project name',
      classColor: 'Project color',
      eventCourse: 'Project or category',
      changeClass: 'Change project',
    },
  },
  {
    id: 'personal',
    name: 'Personal',
    labels: {
      subtitle: 'Your plans, at a glance.',
      tabImport: 'Import dates',
      tabClasses: 'Categories',
      importHeading: 'Import dates from a file',
      classesHeading: 'Your categories',
      className: 'Category name',
      classColor: 'Category color',
      eventCourse: 'Category',
      changeClass: 'Change category',
    },
  },
];

/**
 * Removes characters that can hide or disguise text: control characters,
 * invisible formatting (zero-width spaces, right-to-left overrides that can
 * reverse how a name reads), and line breaks. Whitespace is collapsed.
 */
export function cleanLabel(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Length in characters as a person counts them, not UTF-16 units. */
export function labelLength(value: string): number {
  return [...value].length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null)
  );
}

/**
 * Stored names are untrusted: only known keys are read (own properties only),
 * each is cleaned, and anything empty, too long, or equal to its default is
 * dropped. Unknown keys never reach the app.
 */
export function parseStoredLabels(value: unknown): LabelOverrides {
  if (!isRecord(value)) return {};
  const overrides: LabelOverrides = {};
  for (const field of LABEL_FIELDS) {
    if (!Object.hasOwn(value, field.key)) continue;
    const raw = value[field.key];
    if (typeof raw !== 'string' || raw.length > field.max * 4) continue;
    const clean = cleanLabel(raw);
    if (!clean || labelLength(clean) > field.max || clean === field.fallback) {
      continue;
    }
    overrides[field.key] = clean;
  }
  return overrides;
}

export function resolveLabels(overrides: LabelOverrides): Labels {
  return { ...DEFAULT_LABELS, ...overrides };
}

export type LabelErrors = Partial<Record<LabelKey, string>>;

/**
 * Turns the settings form into overrides. A blank field means "use the
 * default"; text over the limit is reported, not silently cut.
 */
export function validateLabelDraft(draft: Readonly<Labels>): {
  overrides: LabelOverrides;
  errors: LabelErrors;
} {
  const overrides: LabelOverrides = {};
  const errors: LabelErrors = {};
  for (const field of LABEL_FIELDS) {
    const clean = cleanLabel(draft[field.key]);
    if (labelLength(clean) > field.max) {
      errors[field.key] = `Keep this name to ${field.max} characters or fewer.`;
    } else if (clean && clean !== field.fallback) {
      overrides[field.key] = clean;
    }
  }
  return { overrides, errors };
}

export function labelMax(key: LabelKey): number {
  return FIELD_BY_KEY.get(key)?.max ?? 0;
}
