import { ACCENT_PRESETS } from '../../core/settings/accent';
import {
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  type LayoutMode,
  type Settings,
  type ThemeMode,
} from '../../core/settings/settings';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { SettingsSection } from './SettingsSection';
import { useSettings } from './use-settings';

const FALLBACK_ACCENT = '#3b6fd6';
const THEME_OPTIONS: ThemeMode[] = ['system', 'light', 'dark'];
const LAYOUT_OPTIONS: Array<{ value: LayoutMode; label: string }> = [
  { value: 'stacked', label: es.settings.layout.stacked },
  { value: 'side-by-side', label: es.settings.layout.sideBySide },
];

function AccentPicker({
  accent,
  onChange,
}: {
  accent: string | null;
  onChange: (accent: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span>{es.settings.accent.label}</span>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-pressed={accent === null}
          variant={accent === null ? 'primary' : 'secondary'}
          onClick={() => onChange(null)}
        >
          {es.settings.accent.default}
        </Button>
        {ACCENT_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-label={es.settings.accent.presets[preset.id]}
            aria-pressed={accent === preset.color}
            title={es.settings.accent.presets[preset.id]}
            style={{ backgroundColor: preset.color }}
            className={`h-6 w-6 rounded-full border-2 ${
              accent === preset.color ? 'border-fg' : 'border-transparent'
            }`}
            onClick={() => onChange(preset.color)}
          />
        ))}
        <input
          type="color"
          aria-label={es.settings.accent.custom}
          value={accent ?? FALLBACK_ACCENT}
          className="h-7 w-9 cursor-pointer rounded border border-border-strong bg-field"
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      <p className="text-xs text-fg-muted">{es.settings.accent.adjusted}</p>
    </div>
  );
}

export function AppearanceSettings() {
  const { settings: store } = useStores();
  const settings = useSettings((state) => state.settings);
  const change = (patch: Partial<Settings>) => void store.getState().update(patch);

  return (
    <SettingsSection title={es.settings.sections.appearance}>
      <label className="flex items-center justify-between gap-3">
        {es.settings.theme.label}
        <select
          value={settings.theme}
          className="rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) => change({ theme: event.target.value as ThemeMode })}
        >
          {THEME_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {es.settings.theme[option]}
            </option>
          ))}
        </select>
      </label>
      <AccentPicker accent={settings.accent} onChange={(accent) => change({ accent })} />
      <label className="flex flex-col gap-1">
        <span className="flex justify-between">
          {es.settings.fontSize.label}
          <span className="text-fg-muted">{es.settings.fontSize.value(settings.fontSize)}</span>
        </span>
        <input
          type="range"
          min={FONT_SIZE_MIN}
          max={FONT_SIZE_MAX}
          value={settings.fontSize}
          onChange={(event) => change({ fontSize: Number(event.target.value) })}
        />
      </label>
      <label className="flex items-center justify-between gap-3">
        {es.settings.layout.label}
        <select
          value={settings.layout}
          className="rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) => change({ layout: event.target.value as LayoutMode })}
        >
          {LAYOUT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </SettingsSection>
  );
}
