/** The color tokens a theme controls; see styles/tokens.css. */
export const PALETTE_TOKENS = [
  '--ink',
  '--muted',
  '--line',
  '--blue',
  '--blue-hover',
  '--tint',
  '--paper',
  '--panel-line',
  '--field-line',
  '--label',
  '--placeholder',
  '--outside-date',
  '--event-action-line',
  '--success',
  '--error',
  '--selection',
  '--scrollbar',
] as const;

export type PaletteToken = (typeof PALETTE_TOKENS)[number];

export interface ThemePalette {
  scheme: 'light' | 'dark';
  tokens: Record<PaletteToken, string>;
}

type Rgb = readonly [number, number, number];

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
/** WCAG AA for body text; every text token is held to at least this. */
const READABLE = 4.5;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
}

function parseHex(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex(color: Rgb): string {
  return `#${color
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Linear blend: 0 returns `from`, 1 returns `to`. */
function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

function luminance(color: Rgb): number {
  const [red, green, blue] = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: Rgb, second: Rgb): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (left, right) => right - left,
  ) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

export function contrastRatio(first: string, second: string): number {
  return contrast(parseHex(first), parseHex(second));
}

/**
 * Nudges a color toward black or white only as far as needed to reach the
 * target contrast against every surface it is drawn on.
 */
function ensureContrast(
  color: Rgb,
  surfaces: readonly Rgb[],
  pole: Rgb,
  target: number,
): Rgb {
  for (let step = 0; step <= 50; step += 1) {
    const candidate = mix(color, pole, step / 50);
    if (surfaces.every((surface) => contrast(candidate, surface) >= target)) {
      return candidate;
    }
  }
  return pole;
}

/**
 * Builds a full, readable palette from the two colors a user picks. The
 * background is used exactly; the accent and derived text colors are adjusted
 * when the picked combination would otherwise be hard to read.
 */
export function buildPalette(accent: string, background: string): ThemePalette {
  const paper = parseHex(background);
  const dark = contrast(WHITE, paper) > contrast(BLACK, paper);
  // Text moves toward this end of the scale to gain contrast.
  const pole = dark ? WHITE : BLACK;

  // Accent is used as text and as a button fill behind paper-colored text.
  let blue = ensureContrast(parseHex(accent), [paper], pole, READABLE + 0.3);
  let tint = mix(paper, blue, dark ? 0.12 : 0.09);
  // Mid-brightness backgrounds have little contrast to spare, so the tinted
  // surface moves away from the text color instead of toward the accent.
  if (contrast(pole, tint) < 5.5) {
    tint = mix(paper, dark ? BLACK : WHITE, 0.1);
  }
  blue = ensureContrast(blue, [paper, tint], pole, READABLE);
  const surfaces = [paper, tint];

  const ink = ensureContrast(
    mix(dark ? [238, 241, 247] : [22, 30, 44], blue, 0.1),
    surfaces,
    pole,
    10,
  );
  const soft = (amount: number, on: readonly Rgb[] = surfaces) =>
    ensureContrast(mix(ink, paper, amount), on, pole, READABLE + 0.1);
  const lineBase = mix(ink, blue, 0.4);
  const line = (amount: number) => mix(paper, lineBase, amount);
  const status = (light: Rgb, onDark: Rgb) =>
    ensureContrast(dark ? onDark : light, surfaces, pole, READABLE);

  const tokens: Record<PaletteToken, Rgb> = {
    '--ink': ink,
    '--muted': soft(0.32),
    '--line': line(0.15),
    '--blue': blue,
    '--blue-hover': mix(blue, pole, 0.16),
    '--tint': tint,
    '--paper': paper,
    '--panel-line': line(0.2),
    '--field-line': line(0.3),
    '--label': soft(0.22),
    '--placeholder': soft(0.4, [paper]),
    '--outside-date': soft(0.42, [paper]),
    '--event-action-line': line(0.3),
    '--success': status([37, 75, 50], [143, 214, 164]),
    '--error': status([161, 38, 38], [255, 154, 154]),
    '--selection': mix(paper, blue, 0.26),
    '--scrollbar': line(0.38),
  };

  return {
    scheme: dark ? 'dark' : 'light',
    tokens: Object.fromEntries(
      PALETTE_TOKENS.map((token) => [token, toHex(tokens[token])]),
    ) as Record<PaletteToken, string>,
  };
}
