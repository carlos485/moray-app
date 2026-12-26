import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { useSettings } from './use-settings';

export function TrustedHosts() {
  const { settings } = useStores();
  const trusted = useSettings((state) => state.settings.trustedHosts);
  if (trusted.length === 0) return null;
  const copy = es.settings.trustedHosts;
  return (
    <div className="flex flex-col gap-1">
      <p>{copy.title}</p>
      <ul className="flex flex-col gap-1">
        {trusted.map((entry) => (
          <li key={`${entry.environmentId} ${entry.host}`} className="flex items-center gap-2">
            <span className="font-mono">{entry.host}</span>
            <span className="flex-1 text-xs text-fg-muted">{entry.environmentName}</span>
            <button
              type="button"
              aria-label={copy.removeLabel(entry.host)}
              className="min-h-6 rounded px-2 text-xs hover:bg-chip"
              onClick={() =>
                void settings
                  .getState()
                  .update({ trustedHosts: trusted.filter((other) => other !== entry) })
              }
            >
              {copy.remove}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
