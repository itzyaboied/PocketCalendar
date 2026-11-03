import { describe, expect, it } from 'vitest';
import { parseSyllabus } from './syllabus';

describe('deterministic syllabus extraction', () => {
  it('supports ISO, month-first, day-first, ordinals, and abbreviated months', () => {
    expect(
      parseSyllabus(
        [
          '2026-10-28 — Midterm',
          'Oct. 29th, 2026: Project',
          '30 October 2026 | Paper',
          'Sept 12 — Reading',
          'September 13 — Quiz',
        ].join('\n'),
        2026,
      ).map(({ date, title }) => ({ date, title })),
    ).toEqual([
      { date: '2026-09-12', title: 'Reading' },
      { date: '2026-09-13', title: 'Quiz' },
      { date: '2026-10-28', title: 'Midterm' },
      { date: '2026-10-29', title: 'Project' },
      { date: '2026-10-30', title: 'Paper' },
    ]);
  });

  it('uses the chosen numeric order and interprets two-digit years as 2000–2099', () => {
    expect(parseSyllabus('10/11 — Exam', 2026)[0]?.date).toBe('2026-10-11');
    expect(parseSyllabus('10/11 — Exam', 2026, 'dmy')[0]?.date).toBe(
      '2026-11-10',
    );
    expect(parseSyllabus('28/10/26 — Exam', 2025, 'dmy')[0]?.date).toBe(
      '2026-10-28',
    );
    expect(parseSyllabus('10/28/99 — Exam', 2025)[0]?.date).toBe('2099-10-28');
    expect(parseSyllabus('10/28/2027 — Exam', 2025)[0]?.date).toBe(
      '2027-10-28',
    );
  });

  it('deduplicates repeated matches and preserves source context for multiple dates', () => {
    const text = 'Oct 28 and Nov 12 — Exams';
    const candidates = parseSyllabus(`${text}\n${text}`, 2026);
    expect(candidates).toHaveLength(2);
    expect(candidates.map(({ date }) => date)).toEqual([
      '2026-10-28',
      '2026-11-12',
    ]);
    for (const candidate of candidates) {
      expect(candidate.source).toBe(text);
      expect(candidate.review).toBe(
        'Multiple dates on this line; verify each event.',
      );
    }
  });

  it('rejects impossible dates and does not invent dates from relative or recurring prose', () => {
    expect(
      parseSyllabus(
        'February 29 — Exam\nApril 31 — Paper\nNext Friday — Quiz\nEvery Monday — Lab',
        2026,
      ),
    ).toEqual([]);
    expect(parseSyllabus('February 29 — Exam', 2028)[0]?.date).toBe(
      '2028-02-29',
    );
  });

  it('retains fallback titles, normalized whitespace, and source/title length limits', () => {
    expect(parseSyllabus('Oct 28', 2026)[0]?.title).toBe('Syllabus event');
    expect(parseSyllabus('Oct 28 —   Research   paper ', 2026)[0]?.title).toBe(
      'Research paper',
    );
    const candidate = parseSyllabus(`Oct 28 — ${'x'.repeat(1000)}`, 2026)[0];
    expect(candidate?.title).toHaveLength(180);
    expect(candidate?.source).toHaveLength(600);
  });

  it('requires a supported integral fallback year even for explicitly dated text', () => {
    for (const year of [1899, 2201, 2026.5, Number.NaN]) {
      expect(() => parseSyllabus('2026-10-28 — Exam', year)).toThrow(
        'Choose a year',
      );
    }
  });
});
