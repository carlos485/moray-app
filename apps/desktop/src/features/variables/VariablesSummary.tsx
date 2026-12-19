import { useMemo } from 'react';
import {
  collectUsedNames,
  summarizeVariables,
  type LevelValue,
  type SummaryRow,
  type SummaryStatus,
} from '../../core/variables/summary';
import type { EndpointRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useEditorContext } from '../endpoint-editor/use-editor-context';

const STATUS_CLASSES: Record<SummaryStatus, string> = {
  ok: 'text-fg-muted',
  shadowed: 'text-method-post',
  undefined: 'text-method-delete',
  disabled: 'text-fg-muted',
};

const NOT_DEFINED = '—';

/** What the user sees: drafts win over the saved endpoint, and unsaved endpoints count too. */
function visibleEndpoints(content: CollectionContent): EndpointRecord[] {
  const drafted = new Set(content.drafts.map((draft) => draft.endpointId));
  return [
    ...content.endpoints.filter((endpoint) => !drafted.has(endpoint.id)),
    ...content.drafts.map((draft) => draft.endpoint),
  ];
}

function LevelCell({ level }: { level: LevelValue | null }) {
  if (level === null) return <span className="text-fg-muted">{NOT_DEFINED}</span>;
  return <span>{level.value ?? es.editor.variable.hidden}</span>;
}

function EffectiveCell({
  row,
  environmentName,
}: {
  row: SummaryRow;
  environmentName: string | null;
}) {
  if (row.effective === null) return <span className="text-fg-muted">{NOT_DEFINED}</span>;
  const source =
    row.effective.source === 'environment' && environmentName
      ? `${es.editor.variable.sources.environment} «${environmentName}»`
      : es.editor.variable.sources[row.effective.source];
  return (
    <span>
      {row.effective.value ?? es.editor.variable.hidden}{' '}
      <span className="text-xs text-fg-muted">({source})</span>
    </span>
  );
}

interface VariablesSummaryProps {
  collectionId: string;
  content: CollectionContent;
}

export function VariablesSummary({ collectionId, content }: VariablesSummaryProps) {
  const { context } = useEditorContext(collectionId, content);
  const rows = useMemo(() => {
    const usedNames = collectUsedNames(
      visibleEndpoints(content),
      content.environments.map((environment) => environment.baseUrl ?? ''),
    );
    return summarizeVariables(context.variables, usedNames);
  }, [content, context.variables]);

  if (rows.length === 0) return <p className="text-fg-muted">{es.variables.summary.empty}</p>;

  return (
    <div className="flex flex-col gap-2">
      {context.environment === null && (
        <p className="text-xs text-fg-muted">{es.variables.summary.noEnvironment}</p>
      )}
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-fg-muted">
          <tr>
            <th>{es.variables.summary.name}</th>
            <th>{es.variables.summary.collection}</th>
            <th>{es.variables.summary.environment}</th>
            <th>{es.variables.summary.custom}</th>
            <th>{es.variables.summary.effective}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t border-border">
              <td className="py-1 pr-2 font-mono">{row.name}</td>
              <td className="py-1 pr-2 font-mono">
                <LevelCell level={row.collection} />
              </td>
              <td className="py-1 pr-2 font-mono">
                <LevelCell level={row.environment} />
              </td>
              <td className="py-1 pr-2 font-mono">
                <LevelCell level={row.custom} />
              </td>
              <td className="py-1 pr-2 font-mono">
                <EffectiveCell row={row} environmentName={context.environment?.name ?? null} />
              </td>
              <td
                className={`py-1 text-xs ${STATUS_CLASSES[row.status]}`}
                title={
                  row.status === 'shadowed' || row.status === 'undefined'
                    ? es.variables.summary.statusHint[row.status]
                    : undefined
                }
              >
                {es.variables.summary.status[row.status]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
