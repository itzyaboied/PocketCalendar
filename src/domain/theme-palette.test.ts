import { describe, expect, it } from 'vitest';
import { buildPalette, contrastRatio, PALETTE_TOKENS } from './theme-palette';

const COLORS = [
  '#000000',
  '#ffffff',
  '#808080',
  '#ff0000',
  '#00ff00',
  '#0000ff',
  '#ffff00',
  '#ff00ff',
  '#00ffff',
  '#284cc2',
  '#0f766e',
  '#fdf6e3',
  '#141b2b',
  '#f2c94c',
  '#3b1d0f',
  '#c0c0c0',
];

// Text tokens and the surfaces they are drawn on.
const TEXT_ON_BOTH = [
  '--ink',
  '--muted',
  '--label',
  '--blue',
  '--error',
] as const;
const TEXT_ON_PAPER = ['--placeholder', '--outside-date', '--success'] as const;

describe('buildPalette', () => {
  it('returns every token as a hex color and keeps the picked background', () => {
    const palette = buildPalette('#0f766e', '#FDF6E3');
    for (const token of PALETTE_TOKENS) {
      expect(palette.tokens[token]).toMatch(/^#[\da-f]{6}$/);
    }
    expect(palette.tokens['--paper']).toBe('#fdf6e3');
    expect(palette.scheme).toBe('light');
    expect(buildPalette('#8fa8ff', '#141b2b').scheme).toBe('dark');
  });

  it('leaves an already-readable accent untouched', () => {
    expect(buildPalette('#284cc2', '#ffffff').tokens['--blue']).toBe('#284cc2');
  });

  it('keeps text readable for every accent and background combination', () => {
    for (const accent of COLORS) {
      for (const background of COLORS) {
        const { tokens } = buildPalette(accent, background);
        // A mid-gray background cannot reach more than about 5:1 with anything.
        const reachable = Math.max(
          contrastRatio('#000000', tokens['--tint']),
          contrastRatio('#ffffff', tokens['--tint']),
        );
        const target = Math.min(4.5, reachable) - 0.05;
        const label = `${accent} on ${background}`;
        for (const token of TEXT_ON_BOTH) {
          expect(
            contrastRatio(tokens[token], tokens['--paper']),
            `${token} vs paper, ${label}`,
          ).toBeGreaterThanOrEqual(target);
          expect(
            contrastRatio(tokens[token], tokens['--tint']),
            `${token} vs tint, ${label}`,
          ).toBeGreaterThanOrEqual(target);
        }
        for (const token of TEXT_ON_PAPER) {
          expect(
            contrastRatio(tokens[token], tokens['--paper']),
            `${token} vs paper, ${label}`,
          ).toBeGreaterThanOrEqual(target);
        }
      }
    }
  });
});
