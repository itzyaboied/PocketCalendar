import { describe, expect, it } from 'vitest';
import { parseEventDraftSession, parseImportSession } from './popup-session';

const draft = { title: 'Exam', date: '2026-11-02', time: '09:00', course: '' };

describe('parseEventDraftSession', () => {
  it('accepts a new-event draft and an edit draft', () => {
    expect(
      parseEventDraftSession({
        selectedDate: '2026-11-02',
        eventId: null,
        draft,
      }),
    ).toEqual({ selectedDate: '2026-11-02', eventId: null, draft });
    expect(
      parseEventDraftSession({
        selectedDate: '2026-11-02',
        eventId: 'a',
        draft,
      })?.eventId,
    ).toBe('a');
  });

  it('keeps half-typed field values, including an unfinished date', () => {
    expect(
      parseEventDraftSession({
        selectedDate: '2026-11-02',
        eventId: null,
        draft: { ...draft, title: '', date: '' },
      })?.draft,
    ).toEqual({ ...draft, title: '', date: '' });
  });

  it('drops malformed or oversized data', () => {
    for (const value of [
      undefined,
      null,
      'text',
      [],
      { selectedDate: 'tomorrow', eventId: null, draft },
      { selectedDate: '2026-11-02', eventId: 7, draft },
      {
        selectedDate: '2026-11-02',
        eventId: null,
        draft: { ...draft, time: 9 },
      },
      {
        selectedDate: '2026-11-02',
        eventId: null,
        draft: { ...draft, title: 'x'.repeat(181) },
      },
    ]) {
      expect(parseEventDraftSession(value)).toBeNull();
    }
  });
});

describe('parseImportSession', () => {
  const session = {
    course: 'History 202',
    colorChoice: { classKey: 'history 202', color: '#a83c72' },
    year: '2027',
    order: 'dmy',
    text: 'March 3 Midterm',
    candidates: [
      {
        id: '0',
        date: '2027-03-03',
        title: 'Midterm',
        source: 'March 3 Midterm',
        review: '',
        included: false,
      },
    ],
  };

  it('round-trips a full import in progress', () => {
    expect(parseImportSession(JSON.parse(JSON.stringify(session)))).toEqual(
      session,
    );
  });

  it('ignores an invalid color but keeps the rest', () => {
    expect(
      parseImportSession({
        ...session,
        colorChoice: { classKey: 'x', color: 'red' },
      })?.colorChoice,
    ).toBeNull();
  });

  it('drops malformed sessions', () => {
    for (const value of [
      undefined,
      { ...session, order: 'ymd' },
      { ...session, text: 5 },
      { ...session, candidates: 'none' },
      { ...session, candidates: [{ id: '0' }] },
      { ...session, text: 'x'.repeat(1_500_001) },
    ]) {
      expect(parseImportSession(value)).toBeNull();
    }
  });
});
