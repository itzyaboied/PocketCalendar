import { describe, expect, it } from 'vitest';
import {
  cleanLabel,
  DEFAULT_LABELS,
  LABEL_FIELDS,
  LABEL_PRESETS,
  parseStoredLabels,
  resolveLabels,
  validateLabelDraft,
} from './labels';

describe('cleanLabel', () => {
  it('removes hidden and direction-changing characters and collapses spaces', () => {
    expect(cleanLabel('  Pro​jects \n\t now ')).toBe('Projects now');
    // A right-to-left override could make a name read backwards.
    expect(cleanLabel('‮stcejorP')).toBe('stcejorP');
    expect(cleanLabel('Tab\u0000\u0007')).toBe('Tab');
    expect(cleanLabel('﻿Work ')).toBe('Work');
  });

  it('keeps ordinary text, accents and other scripts', () => {
    expect(cleanLabel('Cursos de español')).toBe('Cursos de español');
    expect(cleanLabel('課題')).toBe('課題');
    expect(cleanLabel('<b>Classes</b>')).toBe('<b>Classes</b>');
  });
});

describe('parseStoredLabels', () => {
  it('ignores anything that is not a plain object', () => {
    for (const value of [undefined, null, 'Projects', 7, ['Projects']]) {
      expect(parseStoredLabels(value)).toEqual({});
    }
    expect(parseStoredLabels(new Date())).toEqual({});
  });

  it('keeps only known names, cleaned and within their limits', () => {
    expect(
      parseStoredLabels({
        tabClasses: ' Projects​ ',
        tabImport: 'x'.repeat(21),
        importHeading: 42,
        subtitle: '   ',
        tabBackup: 'Backup',
        unknown: 'ignored',
      }),
    ).toEqual({ tabClasses: 'Projects' });
  });

  it('never reads inherited or prototype keys', () => {
    const polluted = JSON.parse(
      '{"__proto__": {"tabClasses": "Hacked"}, "constructor": "x"}',
    ) as unknown;
    expect(parseStoredLabels(polluted)).toEqual({});
    expect(({} as Record<string, unknown>).tabClasses).toBeUndefined();
    const inherited = Object.create({ tabClasses: 'Hacked' }) as object;
    expect(parseStoredLabels(inherited)).toEqual({});
  });
});

describe('validateLabelDraft', () => {
  it('turns blank fields back into defaults and keeps real changes', () => {
    const result = validateLabelDraft({
      ...DEFAULT_LABELS,
      subtitle: '   ',
      tabClasses: 'Projects',
    });
    expect(result.errors).toEqual({});
    expect(result.overrides).toEqual({ tabClasses: 'Projects' });
    expect(resolveLabels(result.overrides).subtitle).toBe(
      DEFAULT_LABELS.subtitle,
    );
  });

  it('reports a name over its limit instead of cutting it', () => {
    const result = validateLabelDraft({
      ...DEFAULT_LABELS,
      tabCalendar: 'x'.repeat(21),
    });
    expect(result.errors.tabCalendar).toMatch(/20 characters/);
  });

  it('ships presets that fit every limit', () => {
    for (const preset of LABEL_PRESETS) {
      const result = validateLabelDraft(resolveLabels(preset.labels));
      expect(result.errors).toEqual({});
      expect(result.overrides).toEqual(preset.labels);
    }
    expect(
      LABEL_FIELDS.every((field) => field.fallback.length <= field.max),
    ).toBe(true);
  });
});
