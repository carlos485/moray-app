import { describeAge } from '../../core/format/age';
import type { CollectionRecord } from '../../data/local/records';
import type { CollectionSummary } from '../../data/local/repositories/collections';
import { es } from '../../i18n/es';
import { COLLECTION_COLOR_HEX } from '../../ui/collection-colors';
import { editedText } from '../collections/age-text';

interface CollectionCardProps {
  collection: CollectionRecord;
  summary: CollectionSummary | undefined;
  onOpen: () => void;
}

function metaLine(summary: CollectionSummary | undefined): string {
  if (!summary) return '';
  return `${es.picker.endpoints(summary.endpointCount)} · ${editedText(describeAge(summary.updatedAt))}`;
}

function EnvironmentChips({ names }: { names: string[] }) {
  if (names.length === 0) {
    return <span className="text-xs text-fg-muted">{es.home.noEnvironments}</span>;
  }
  return (
    <span className="flex flex-wrap gap-1">
      {names.map((name) => (
        <span key={name} className="rounded bg-chip px-1.5 py-px font-mono text-[11px] text-fg">
          {name}
        </span>
      ))}
    </span>
  );
}

export function CollectionCard({ collection, summary, onOpen }: CollectionCardProps) {
  return (
    <button
      type="button"
      className="card-hover flex flex-col gap-2 rounded-[10px] border border-border bg-card px-4 py-3.5 text-left"
      onClick={onOpen}
    >
      <span className="flex w-full items-center gap-2">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: COLLECTION_COLOR_HEX[collection.color] }}
        />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{collection.name}</span>
      </span>
      <span className="text-fg-muted">{metaLine(summary)}</span>
      <EnvironmentChips names={summary?.environmentNames ?? []} />
      <span className="w-full border-t border-border pt-2 text-xs text-fg-muted">
        {es.home.onlyYou}
      </span>
    </button>
  );
}
