import { es } from '../../i18n/es';
import { MethodBadge } from '../../ui/MethodBadge';
import type { OpenEndpointRow } from './sidebar-model';

interface OpenEndpointsProps {
  rows: OpenEndpointRow[];
  selectedId: string | null;
  onSelect: (endpointId: string) => void;
  onClose: (row: OpenEndpointRow) => void;
}

export function OpenEndpoints({ rows, selectedId, onSelect, onClose }: OpenEndpointsProps) {
  return (
    <section aria-label={es.sidebar.open} className="border-b border-border px-2 py-2">
      <h2 className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
        {es.sidebar.open}
      </h2>
      {rows.length === 0 ? (
        <p className="px-1 text-xs text-fg-muted">{es.sidebar.openEmpty}</p>
      ) : (
        <ul>
          {rows.map((row) => (
            <li
              key={row.endpoint.id}
              className={`group flex items-center gap-1 rounded px-1 ${
                row.endpoint.id === selectedId ? 'bg-sel' : 'hover:bg-chip'
              }`}
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-sm"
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
                className="px-1 opacity-70 hover:opacity-100"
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
