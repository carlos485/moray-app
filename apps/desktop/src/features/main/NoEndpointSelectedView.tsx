import { shortcutLabel } from '../../core/shortcuts/shortcuts';
import type { EndpointRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { Kbd } from '../../ui/Kbd';
import { MethodBadge } from '../../ui/MethodBadge';
import { Logo } from '../../ui/watercolor/Logo';

const CARD_CLASS = 'flex w-75 flex-col gap-1 rounded-lg border border-border px-3.5 py-3';
const CARD_TITLE_CLASS = 'mb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted';
const ROW_CLASS = 'flex items-baseline gap-2 py-1 text-left';

interface NoEndpointSelectedViewProps {
  recent: EndpointRecord[];
  onOpenEndpoint: (endpointId: string) => void;
  onNewEndpoint: () => void;
  onNewFolder: () => void;
  onImport: () => void;
  onEnvironments: () => void;
}

function ActionRow({
  label,
  shortcut,
  onSelect,
}: {
  label: string;
  shortcut?: string;
  onSelect: () => void;
}) {
  return (
    <button type="button" className={`${ROW_CLASS} justify-between`} onClick={onSelect}>
      {label}
      {shortcut && <Kbd>{shortcut}</Kbd>}
    </button>
  );
}

/** Endpoints exist but none is open: the way back into work (recent ones and the usual actions). */
export function NoEndpointSelectedView({
  recent,
  onOpenEndpoint,
  onNewEndpoint,
  onNewFolder,
  onImport,
  onEnvironments,
}: NoEndpointSelectedViewProps) {
  const copy = es.main.noSelection;
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-5.5 p-8 text-center">
      <div className="opacity-70 [[data-theme=dark]_&]:opacity-55">
        <Logo size={88} />
      </div>
      <div>
        <h1 className="mb-1.5 text-xl font-semibold">{copy.title}</h1>
        <p className="text-fg-muted">
          {copy.hint} <Kbd>{shortcutLabel('search')}</Kbd>
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-4 text-left">
        {recent.length > 0 && (
          <div className={CARD_CLASS}>
            <h2 className={CARD_TITLE_CLASS}>{copy.recent}</h2>
            {recent.map((endpoint) => (
              <button
                key={endpoint.id}
                type="button"
                className={ROW_CLASS}
                onClick={() => onOpenEndpoint(endpoint.id)}
              >
                <MethodBadge method={endpoint.method} />
                <span className="min-w-0 flex-1 truncate">{endpoint.name}</span>
                <span className="max-w-28 truncate font-mono text-[11px] text-fg-muted">
                  {endpoint.url}
                </span>
              </button>
            ))}
          </div>
        )}
        <div className={CARD_CLASS}>
          <h2 className={CARD_TITLE_CLASS}>{copy.actions}</h2>
          <ActionRow
            label={copy.newEndpoint}
            shortcut={shortcutLabel('newEndpoint')}
            onSelect={onNewEndpoint}
          />
          <ActionRow label={copy.newFolder} onSelect={onNewFolder} />
          <ActionRow label={copy.import} onSelect={onImport} />
          <ActionRow
            label={copy.environments}
            shortcut={shortcutLabel('environments')}
            onSelect={onEnvironments}
          />
        </div>
      </div>
    </section>
  );
}
