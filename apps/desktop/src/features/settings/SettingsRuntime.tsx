import { useEffect, useState } from 'react';
import { useSettings } from './use-settings';
import { DARK_SCHEME_QUERY, applyAppearance, systemPrefersDark } from './apply-appearance';

/** Keeps the document in step with the appearance settings, including the system theme. */
export function SettingsRuntime() {
  const theme = useSettings((state) => state.settings.theme);
  const accent = useSettings((state) => state.settings.accent);
  const fontSize = useSettings((state) => state.settings.fontSize);
  const [prefersDark, setPrefersDark] = useState(systemPrefersDark);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(DARK_SCHEME_QUERY);
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    applyAppearance(document.documentElement, { theme, accent, fontSize }, prefersDark);
  }, [theme, accent, fontSize, prefersDark]);

  return null;
}
