import { useState, type ReactNode } from 'react';
import { ACCENT_PRESETS } from '../../core/settings/accent';
import {
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  TIMEOUT_MAX_SECONDS,
  type LayoutMode,
  type Settings,
  type ThemeMode,
} from '../../core/settings/settings';
import { COLLECTION_SHORTCUT_KEYS, SHORTCUTS, shortcutKeys } from '../../core/shortcuts/shortcuts';
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { VaultMenuDialog } from '../vault/VaultMenuDialog';
import { useVault } from '../vault/use-vault';
import { useSettings } from './use-settings';

const FALLBACK_ACCENT = '#3b6fd6';
const THEME_OPTIONS: ThemeMode[] = ['system', 'light', 'dark'];
const LAYOUT_OPTIONS: Array<{ value: LayoutMode; label: string }> = [
  { value: 'stacked', label: es.settings.layout.stacked },
  { value: 'side-by-side', label: es.settings.layout.sideBySide },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">{title}</h3>
      {children}
    </section>
  );
}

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

function CheckboxRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

function SecuritySection() {
  const { vault } = useStores();
  const sessionMinutes = useVault((state) => state.sessionMinutes);
  const deviceOpen = useVault((state) => state.status.deviceOpen);
  const [vaultOpen, setVaultOpen] = useState(false);

  return (
    <Section title={es.settings.sections.security}>
      <label className="flex items-center justify-between gap-3">
        {es.settings.vaultSession}
        <input
          type="number"
          min={MIN_SESSION_MINUTES}
          max={MAX_SESSION_MINUTES}
          value={sessionMinutes}
          className="w-16 rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) => void vault.getState().setSessionMinutes(Number(event.target.value))}
        />
      </label>
      {deviceOpen && (
        <div>
          <Button onClick={() => setVaultOpen(true)}>{es.settings.openVault}</Button>
        </div>
      )}
      {vaultOpen && <VaultMenuDialog onClose={() => setVaultOpen(false)} />}
    </Section>
  );
}

function ShortcutsSection() {
  return (
    <Section title={es.settings.sections.shortcuts}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {SHORTCUTS.map((shortcut) => (
          <div key={shortcutKeys(shortcut)} className="contents">
            <dt className="font-mono text-fg-muted">{shortcutKeys(shortcut)}</dt>
            <dd>{es.shortcuts[shortcut.id]}</dd>
          </div>
        ))}
        <dt className="font-mono text-fg-muted">{COLLECTION_SHORTCUT_KEYS}</dt>
        <dd>{es.shortcuts.goToCollection}</dd>
      </dl>
    </Section>
  );
}

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { settings: store } = useStores();
  const settings = useSettings((state) => state.settings);
  const change = (patch: Partial<Settings>) => void store.getState().update(patch);

  return (
    <Dialog
      title={es.settings.title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => void store.getState().reset()}>{es.settings.reset}</Button>
          <Button variant="primary" onClick={onClose}>
            {es.common.close}
          </Button>
        </>
      }
    >
      <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto pr-1">
        <Section title={es.settings.sections.appearance}>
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
        </Section>
        <Section title={es.settings.sections.requests}>
          <label className="flex items-center justify-between gap-3">
            <span className="flex flex-col">
              {es.settings.timeout.label}
              <span className="text-xs text-fg-muted">{es.settings.timeout.hint}</span>
            </span>
            <input
              type="number"
              min={0}
              max={TIMEOUT_MAX_SECONDS}
              value={settings.timeoutSeconds}
              className="w-20 rounded border border-border-strong bg-field px-2 py-1"
              onChange={(event) => change({ timeoutSeconds: Number(event.target.value) })}
            />
          </label>
          <CheckboxRow
            label={es.settings.followRedirects}
            checked={settings.followRedirects}
            onChange={(followRedirects) => change({ followRedirects })}
          />
          <CheckboxRow
            label={es.settings.ignoreSsl}
            checked={settings.ignoreSslErrors}
            onChange={(ignoreSslErrors) => change({ ignoreSslErrors })}
          />
          {settings.ignoreSslErrors && (
            <p role="note" className="text-xs text-method-post">
              {es.settings.ignoreSslWarning}
            </p>
          )}
        </Section>
        <Section title={es.settings.sections.editing}>
          <CheckboxRow
            label={es.settings.autosave}
            checked={settings.autosave}
            onChange={(autosave) => change({ autosave })}
          />
        </Section>
        <SecuritySection />
        <ShortcutsSection />
      </div>
    </Dialog>
  );
}
