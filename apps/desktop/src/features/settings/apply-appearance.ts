import { deriveAccent } from '../../core/settings/accent';
import { resolveTheme, type Settings } from '../../core/settings/settings';

const ACCENT_PROPERTY = '--accent';
const ON_ACCENT_PROPERTY = '--on-accent';

/**
 * Puts the appearance settings on the document: the theme attribute, the accent (pulled until it
 * reads on the theme's surfaces) and the base font size, which every rem-based size follows.
 */
export function applyAppearance(
  root: HTMLElement,
  settings: Pick<Settings, 'theme' | 'accent' | 'fontSize'>,
  systemPrefersDark: boolean,
): void {
  const theme = resolveTheme(settings.theme, systemPrefersDark);
  root.dataset.theme = theme;
  root.style.fontSize = `${settings.fontSize}px`;

  const derived = settings.accent ? deriveAccent(settings.accent, theme) : null;
  if (derived) {
    root.style.setProperty(ACCENT_PROPERTY, derived.accent);
    root.style.setProperty(ON_ACCENT_PROPERTY, derived.onAccent);
  } else {
    root.style.removeProperty(ACCENT_PROPERTY);
    root.style.removeProperty(ON_ACCENT_PROPERTY);
  }
}

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export function systemPrefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_SCHEME_QUERY).matches;
}
