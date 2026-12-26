import { parseHex } from './color';

export type ThemeMode = 'system' | 'light' | 'dark';
export type LayoutMode = 'stacked' | 'side-by-side';

export interface Settings {
  theme: ThemeMode;
  /** `null` keeps the theme's own accent. */
  accent: string | null;
  fontSize: number;
  layout: LayoutMode;
  /** Seconds; 0 means no limit. */
  timeoutSeconds: number;
  followRedirects: boolean;
  ignoreSslErrors: boolean;
  /** Saves a draft as the endpoint after it sat untouched for a while (SPEC §4). */
  autosave: boolean;
  /** Certificates accepted by hand, only on this computer. */
  trustedHosts: TrustedHost[];
}

export interface TrustedHost {
  environmentId: string;
  environmentName: string;
  host: string;
}

export const FONT_SIZE_MIN = 12;
export const FONT_SIZE_MAX = 20;
export const TIMEOUT_MAX_SECONDS = 600;
export const AUTOSAVE_DELAY_MS = 2000;

const THEMES: ThemeMode[] = ['system', 'light', 'dark'];
const LAYOUTS: LayoutMode[] = ['stacked', 'side-by-side'];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: null,
  fontSize: 15,
  layout: 'stacked',
  timeoutSeconds: 30,
  followRedirects: true,
  ignoreSslErrors: false,
  autosave: false,
  trustedHosts: [],
};

function oneOf<Value extends string>(value: unknown, allowed: Value[], fallback: Value): Value {
  return allowed.includes(value as Value) ? (value as Value) : fallback;
}

function clampedNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function isTrustedHost(value: unknown): value is TrustedHost {
  const entry = value as Partial<Record<keyof TrustedHost, unknown>> | null;
  return (
    typeof entry?.environmentId === 'string' &&
    typeof entry.environmentName === 'string' &&
    typeof entry.host === 'string'
  );
}

/** Whatever was stored (older versions, hand edits) becomes valid settings; bad fields fall back. */
export function normalizeSettings(raw: unknown): Settings {
  const stored = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const accent =
    typeof stored.accent === 'string' && parseHex(stored.accent) ? stored.accent : null;
  return {
    theme: oneOf(stored.theme, THEMES, DEFAULT_SETTINGS.theme),
    accent,
    fontSize: clampedNumber(
      stored.fontSize,
      FONT_SIZE_MIN,
      FONT_SIZE_MAX,
      DEFAULT_SETTINGS.fontSize,
    ),
    layout: oneOf(stored.layout, LAYOUTS, DEFAULT_SETTINGS.layout),
    timeoutSeconds: clampedNumber(
      stored.timeoutSeconds,
      0,
      TIMEOUT_MAX_SECONDS,
      DEFAULT_SETTINGS.timeoutSeconds,
    ),
    followRedirects: booleanOr(stored.followRedirects, DEFAULT_SETTINGS.followRedirects),
    ignoreSslErrors: booleanOr(stored.ignoreSslErrors, DEFAULT_SETTINGS.ignoreSslErrors),
    autosave: booleanOr(stored.autosave, DEFAULT_SETTINGS.autosave),
    trustedHosts: Array.isArray(stored.trustedHosts)
      ? stored.trustedHosts.filter(isTrustedHost)
      : [],
  };
}

export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): 'light' | 'dark' {
  if (mode === 'system') return systemPrefersDark ? 'dark' : 'light';
  return mode;
}

const MS_PER_SECOND = 1000;

/** What `http_send` receives (SPEC §8.1). */
export function toSendOptions(settings: Settings): {
  timeoutMs: number;
  followRedirects: boolean;
  ignoreSslErrors: boolean;
} {
  return {
    timeoutMs: settings.timeoutSeconds * MS_PER_SECOND,
    followRedirects: settings.followRedirects,
    ignoreSslErrors: settings.ignoreSslErrors,
  };
}
