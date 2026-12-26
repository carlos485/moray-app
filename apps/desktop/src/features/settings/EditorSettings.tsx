import { TIMEOUT_MAX_SECONDS, type Settings } from '../../core/settings/settings';
import { COLLECTION_SHORTCUT_KEYS, SHORTCUTS, shortcutKeys } from '../../core/shortcuts/shortcuts';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { SettingsSection } from './SettingsSection';
import { TrustedHosts } from './TrustedHosts';
import { useSettings } from './use-settings';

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

function ShortcutsSection() {
  return (
    <SettingsSection title={es.settings.sections.shortcuts}>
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
    </SettingsSection>
  );
}

export function EditorSettings() {
  const { settings: store } = useStores();
  const settings = useSettings((state) => state.settings);
  const change = (patch: Partial<Settings>) => void store.getState().update(patch);

  return (
    <>
      <SettingsSection title={es.settings.sections.requests}>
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
        <TrustedHosts />
      </SettingsSection>
      <SettingsSection title={es.settings.sections.editing}>
        <CheckboxRow
          label={es.settings.autosave}
          checked={settings.autosave}
          onChange={(autosave) => change({ autosave })}
        />
      </SettingsSection>
      <ShortcutsSection />
    </>
  );
}
