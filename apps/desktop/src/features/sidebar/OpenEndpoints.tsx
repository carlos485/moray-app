import { es } from '../../i18n/es';
import { MethodBadge } from '../../ui/MethodBadge';
import type { OpenEndpointRow } from './sidebar-model';

interface OpenEndpointsProps {
  rows: OpenEndpointRow[];
  /** Said while nothing is open; depends on whether the collection has endpoints at all. */
  emptyHint: string;
  selectedId: string | null;
  onSelect: (endpointId: string) => void;
  onClose: (row: OpenEndpointRow) => void;
}

export function OpenEndpoints({
  rows,
  emptyHint,
  selectedId,
  onSelect,
  onClose,
}: OpenEndpointsProps) {
  return (
    <section aria-label={es.sidebar.open} className="border-b border-border pb-2.5">
      <h2 className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
        {es.sidebar.open}
      </h2>
      {rows.length === 0 ? (
        <p className="px-3.5 pb-0.5 pt-1 text-xs leading-[17px] text-fg-muted">{emptyHint}</p>
      ) : (
        <ul className="px-1.5">
          {rows.map((row) => (
            <li
              key={row.endpoint.id}
              className={`flex h-6.5 items-center gap-2 rounded px-2 ${
                row.endpoint.id === selectedId ? 'bg-sel' : 'hover:bg-chip'
              }`}
            >
              <button
                type="button"
                className="flex h-full min-w-0 flex-1 items-center gap-2 text-left text-sm"
                aria-current={row.endpoint.id === selectedId}
                onClick={() => onSelect(row.endpoint.id)}
              >
                <MethodBadge method={row.endpoint.method} />
                <span className="truncate">{row.endpoint.name}</span>
              </button>
              {row.hasDraft && (
                <span
                  role="img"
                  aria-label={es.sidebar.hasDraft}
                  title={es.sidebar.hasDraft}
                  className="text-[10px] text-warn"
                >
                  ●
                </span>
              )}
              <button
                type="button"
                aria-label={`${es.sidebar.closeEndpoint}: ${row.endpoint.name}`}
                className="text-fg-muted hover:text-fg"
                onClick={() => onClose(row)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
