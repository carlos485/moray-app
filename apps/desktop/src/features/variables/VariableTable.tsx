import { useState } from 'react';
import type { VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { ContextMenu } from '../../ui/ContextMenu';
import { LockIcon } from '../../ui/LockIcon';
import { ProtectedValueCell } from '../vault/ProtectedValueCell';

export interface VariableTableProps {
  variables: VariableRecord[];
  /** «Pagos API / qa»: told to the unlock dialog. */
  location: string;
  /** Why another variable wins over this one, or `null`. */
  noteFor: (variable: VariableRecord) => string | null;
  onToggleEnabled: (variable: VariableRecord) => void;
  onEdit: (variable: VariableRecord) => void;
  onDelete: (variable: VariableRecord) => void;
}

type RowProps = Omit<VariableTableProps, 'variables'> & { variable: VariableRecord };

function ValueCell({ variable, location }: { variable: VariableRecord; location: string }) {
  const [revealed, setRevealed] = useState(false);

  if (variable.isProtected) {
    return (
      <ProtectedValueCell
        variableId={variable.id}
        name={variable.key}
        location={location}
        sealed={variable.sealed}
      />
    );
  }
  if (!variable.isSecret) return <span className="font-mono">{variable.value}</span>;
  return (
    <span className="inline-flex items-center gap-2">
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
    </span>
  );
}

function TypeCell({ variable }: { variable: VariableRecord }) {
  if (variable.isProtected) {
    return (
      <span className="inline-flex items-center gap-1 text-accent">
        <LockIcon />
        {es.variables.types.protected}
      </span>
    );
  }
  if (variable.isSecret) {
    return <span className="text-warn">{es.variables.types.secret}</span>;
  }
  return <span className="text-fg-muted">{es.variables.types.normal}</span>;
}

function VariableRow(props: RowProps) {
  const { variable, location, noteFor, onToggleEnabled, onEdit, onDelete } = props;
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const note = noteFor(variable);
  const act = (action: (target: VariableRecord) => void) => () => {
    setMenu(null);
    action(variable);
  };

  return (
    <tr className="border-t border-border">
      <td className="px-2.5 py-1.5">
        <input
          type="checkbox"
          className="accent-accent"
          aria-label={`${es.variables.enabled}: ${variable.key}`}
          checked={variable.enabled}
          onChange={() => onToggleEnabled(variable)}
        />
      </td>
      <th scope="row" className="px-2.5 py-1.5 text-left font-mono font-medium break-all">
        {variable.key}
        {note && <div className="mt-0.5 font-sans text-[11.5px] text-fg-muted">{note}</div>}
      </th>
      <td className="max-w-72 truncate px-2.5 py-1.5">
        <ValueCell variable={variable} location={location} />
      </td>
      <td className="px-2.5 py-1.5">
        <TypeCell variable={variable} />
      </td>
      <td className="px-2.5 py-1.5 text-right">
        <button
          type="button"
          aria-label={es.variables.moreActions(variable.key)}
          aria-haspopup="menu"
          className="px-1 text-fg-muted hover:text-fg"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            setMenu({ x: box.left, y: box.bottom });
          }}
        >
          ⋯
        </button>
        {menu && (
          <ContextMenu
            x={menu.x}
            y={menu.y}
            items={[
              { label: es.variables.edit, onSelect: act(onEdit) },
              { label: es.common.delete, onSelect: act(onDelete) },
            ]}
            onClose={() => setMenu(null)}
          />
        )}
      </td>
    </tr>
  );
}

export function VariableTable({ variables, ...rowProps }: VariableTableProps) {
  const columns = es.variables.columns;
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <table className="w-full text-[12.5px]">
        <thead className="bg-sidebar text-left text-fg-muted">
          <tr>
            <th scope="col" className="w-[7%] px-2.5 py-1.5 font-medium">
              {columns.active}
            </th>
            <th scope="col" className="w-[27%] px-2.5 py-1.5 font-medium">
              {columns.name}
            </th>
            <th scope="col" className="w-[40%] px-2.5 py-1.5 font-medium">
              {columns.value}
            </th>
            <th scope="col" className="w-[20%] px-2.5 py-1.5 font-medium">
              {columns.type}
            </th>
            <th scope="col" className="w-[6%] px-2.5 py-1.5">
              <span className="sr-only">{columns.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {variables.map((variable) => (
            <VariableRow key={variable.id} variable={variable} {...rowProps} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
