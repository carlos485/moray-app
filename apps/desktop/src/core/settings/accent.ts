import { contrastRatio, mixColors, parseHex, toHex, type Rgb } from './color';

export type ResolvedTheme = 'light' | 'dark';

/** WCAG AA for normal text (SPEC §14 / CLAUDE.md: 4.5:1 minimum, muted text included). */
export const MIN_CONTRAST = 4.5;

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];
const STEPS = 20;
const TEXT_ON_DARK_ACCENT = '#ffffff';
const TEXT_ON_LIGHT_ACCENT = '#0f1115';

/** The surfaces accent-colored text sits on, from `styles/index.css`. */
const SURFACES: Record<ResolvedTheme, string[]> = {
  light: ['#ffffff', '#f2f3f5', '#f7f8fa'],
  dark: ['#1e1f22', '#2b2d30', '#26282b'],
};

export interface DerivedAccent {
  accent: string;
  onAccent: string;
}

function worstContrast(color: Rgb, theme: ResolvedTheme): number {
  return Math.min(
    ...SURFACES[theme].map((surface) => contrastRatio(color, parseHex(surface) as Rgb)),
  );
}

/**
 * Keeps the hue the user chose but pulls it toward black (light theme) or white (dark theme)
 * until accent text reads on every surface, then picks the text color that reads on the accent.
 * Returns `null` when the color is not a valid hex.
 */
export function deriveAccent(color: string, theme: ResolvedTheme): DerivedAccent | null {
  const chosen = parseHex(color);
  if (!chosen) return null;
  const target = theme === 'light' ? BLACK : WHITE;
  let accent = chosen;
  for (let step = 1; step <= STEPS && worstContrast(accent, theme) < MIN_CONTRAST; step += 1) {
    accent = mixColors(chosen, target, step / STEPS);
  }
  const onWhite = contrastRatio(accent, WHITE);
  const onDark = contrastRatio(accent, parseHex(TEXT_ON_LIGHT_ACCENT) as Rgb);
  return {
    accent: toHex(accent),
    onAccent: onWhite >= onDark ? TEXT_ON_DARK_ACCENT : TEXT_ON_LIGHT_ACCENT,
  };
}

/** Ready-made accents; the free color input covers the rest. */
export const ACCENT_PRESETS = [
  { id: 'blue', color: '#3b6fd6' },
  { id: 'green', color: '#2e8b57' },
  { id: 'violet', color: '#7a3fc2' },
  { id: 'orange', color: '#d9731a' },
  { id: 'rose', color: '#c2417a' },
] as const;
