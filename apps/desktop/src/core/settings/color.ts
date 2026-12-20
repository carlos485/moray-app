export type Rgb = readonly [number, number, number];

const HEX_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const CHANNEL_MAX = 255;
const HEX_RADIX = 16;
const LINEAR_THRESHOLD = 0.03928;
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722] as const;
const CONTRAST_OFFSET = 0.05;

export function parseHex(color: string): Rgb | null {
  const match = HEX_PATTERN.exec(color.trim());
  if (!match) return null;
  const digits =
    match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join('') : match[1];
  return [0, 2, 4].map((start) =>
    parseInt(digits.slice(start, start + 2), HEX_RADIX),
  ) as unknown as Rgb;
}

export function toHex(rgb: Rgb): string {
  const channels = rgb.map((channel) => Math.round(channel).toString(HEX_RADIX).padStart(2, '0'));
  return `#${channels.join('')}`;
}

function linear(channel: number): number {
  const scaled = channel / CHANNEL_MAX;
  return scaled <= LINEAR_THRESHOLD ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance. */
export function luminance(rgb: Rgb): number {
  return rgb.reduce(
    (total, channel, index) => total + linear(channel) * LUMINANCE_WEIGHTS[index],
    0,
  );
}

/** WCAG contrast ratio, from 1 (identical) to 21 (black on white). */
export function contrastRatio(first: Rgb, second: Rgb): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + CONTRAST_OFFSET) / (darker + CONTRAST_OFFSET);
}

/** `amount` 0 keeps `from`, 1 gives `to`. */
export function mixColors(from: Rgb, to: Rgb, amount: number): Rgb {
  return from.map((channel, index) => channel + (to[index] - channel) * amount) as unknown as Rgb;
}
