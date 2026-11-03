import { validDate } from './dates';
import type { DateOrder, SyllabusCandidate } from './types';

const MONTH_NAMES = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const MONTH_PATTERN =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';

type DateParts = readonly [year: number, month: number, day: number];
interface DatePattern {
  expression: RegExp;
  parts: (match: RegExpMatchArray) => DateParts;
}

function monthNumber(value: string | undefined): number {
  const prefix = (value ?? '').replace('.', '').slice(0, 3).toLowerCase();
  return MONTH_NAMES.findIndex((name) => name.startsWith(prefix)) + 1;
}

/** Deterministic explicit-date extraction; every result still requires user review. */
export function parseSyllabus(
  text: string,
  year: number,
  order: DateOrder = 'mdy',
): SyllabusCandidate[] {
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    throw new Error('Choose a year between 1900 and 2200.');
  }

  const patterns: DatePattern[] = [
    {
      expression: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,
      parts: (match) => [Number(match[1]), Number(match[2]), Number(match[3])],
    },
    {
      expression: new RegExp(
        `\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`,
        'gi',
      ),
      parts: (match) => [
        match[3] ? Number(match[3]) : year,
        monthNumber(match[1]),
        Number(match[2]),
      ],
    },
    {
      expression: new RegExp(
        `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_PATTERN})(?:,?\\s+(\\d{4}))?\\b`,
        'gi',
      ),
      parts: (match) => [
        match[3] ? Number(match[3]) : year,
        monthNumber(match[2]),
        Number(match[1]),
      ],
    },
    {
      expression: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g,
      parts: (match) => [
        match[3] ? Number(match[3]) + (match[3].length === 2 ? 2000 : 0) : year,
        Number(order === 'dmy' ? match[2] : match[1]),
        Number(order === 'dmy' ? match[1] : match[2]),
      ],
    },
  ];

  const candidates: SyllabusCandidate[] = [];
  const seen = new Set<string>();

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const matches: { date: string; index: number }[] = [];

    for (const pattern of patterns) {
      for (const match of line.matchAll(pattern.expression)) {
        const [matchYear, month, day] = pattern.parts(match);
        const date = [
          matchYear,
          String(month).padStart(2, '0'),
          String(day).padStart(2, '0'),
        ].join('-');
        if (validDate(date)) matches.push({ date, index: match.index ?? 0 });
      }
    }

    matches.sort((left, right) => left.index - right.index);
    if (matches.length === 0) continue;

    let title = line;
    for (const pattern of patterns)
      title = title.replace(pattern.expression, ' ');
    title =
      title
        .replace(/^[\s:;|\u2013\u2014,-]+|[\s:;|\u2013\u2014,-]+$/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 180) || 'Syllabus event';

    for (const match of matches) {
      const key = `${match.date}|${title}`;
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push({
        date: match.date,
        title,
        source: line.slice(0, 600),
        review:
          matches.length > 1
            ? 'Multiple dates on this line; verify each event.'
            : 'Verify the event title and date.',
      });
    }
  }

  return candidates.sort((left, right) => left.date.localeCompare(right.date));
}
