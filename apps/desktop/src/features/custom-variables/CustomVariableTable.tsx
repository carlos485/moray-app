import { useState } from 'react';
import type { CustomTarget, CustomVariable } from '../../core/variables/types';
import { es } from '../../i18n/es';
import { ProtectedValueCell } from '../vault/ProtectedValueCell';
import { isTargetActive, targetLabel, type TargetCollection } from './targets';

interface CustomVariableTableProps {
  variables: CustomVariable[];
  targetCollections: TargetCollection[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleEnabled: (variable: CustomVariable) => void;
}

function TargetChip({
  target,
  collections,
}: {
  target: CustomTarget;
  collections: TargetCollection[];
}) {
  const active = isTargetActive(target, collections);
  const tone = active
    ? target.kind === 'all'
      ? 'bg-selsoft'
      : 'bg-chip'
    : 'border border-border text-fg-muted';
  return (
    <li
      title={active ? undefined : es.customVariables.inactiveHint}
      className={`rounded-full px-2 py-px ${tone}`}
    >
      {targetLabel(target, collections)}
      {!active && ` (${es.customVariables.inactive})`}
    </li>
  );
}

function ValueCell({ variable }: { variable: CustomVariable }) {
  const [revealed, setRevealed] = useState(false);

  if (variable.isProtected) {
    return (
      <ProtectedValueCell
        variableId={variable.id}
        name={variable.key}
        location={es.customVariables.title}
        sealed={variable.sealed}
      />
    );
  }
  if (!variable.isSecret) return <span className="font-mono">{variable.value}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-mono text-fg-muted">
        {revealed ? variable.value : es.variables.masked}
      </span>
      <button
        type="button"
        className="text-xs text-accent hover:underline"
        onClick={() => setRevealed(!revealed)}
      >
        {revealed ? es.variables.hide : es.variables.reveal}
        <span className="sr-only">: {variable.key}</span>
      </button>
      <span className="text-[11px] text-warn">{es.customVariables.secretTag}</span>
    </span>
  );
}

export function CustomVariableTable({
  variables,
  targetCollections,
  selectedId,
  onSelect,
  onToggleEnabled,
}: CustomVariableTableProps) {
  const columns = es.customVariables.columns;
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <table className="w-full text-[12.5px]">
        <thead className="bg-sidebar text-left text-fg-muted">
          <tr>
            <th scope="col" className="w-[8%] px-2.5 py-1.5 font-medium">
              {es.variables.columns.active}
            </th>
            <th scope="col" className="w-[20%] px-2.5 py-1.5 font-medium">
              {columns.name}
            </th>
            <th scope="col" className="w-[24%] px-2.5 py-1.5 font-medium">
              {columns.value}
            </th>
            <th scope="col" className="px-2.5 py-1.5 font-medium">
              {columns.targets}
            </th>
          </tr>
        </thead>
        <tbody>
          {variables.map((variable) => (
            <tr
              key={variable.id}
              aria-selected={variable.id === selectedId}
              className={`border-t border-border align-top ${variable.id === selectedId ? 'bg-sel' : ''}`}
            >
              <td className="px-2.5 py-1.5">
                <input
                  type="checkbox"
                  className="accent-accent"
                  aria-label={`${es.variables.enabled}: ${variable.key}`}
                  checked={variable.enabled}
                  onChange={() => onToggleEnabled(variable)}
                />
              </td>
              <th scope="row" className="px-2.5 py-1.5 text-left font-medium">
                <button
                  type="button"
                  className={`font-mono break-all hover:underline ${variable.enabled ? '' : 'text-fg-muted'}`}
                  onClick={() => onSelect(variable.id)}
                >
                  {variable.key}
                </button>
              </th>
              <td
                className={`max-w-48 truncate px-2.5 py-1.5 ${variable.enabled ? '' : 'text-fg-muted'}`}
              >
                <ValueCell variable={variable} />
              </td>
              <td className="px-2.5 py-1.5">
                <ul className="flex flex-wrap gap-1">
                  {variable.targets.map((target) => (
                    <TargetChip
                      key={JSON.stringify(target)}
                      target={target}
                      collections={targetCollections}
                    />
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
