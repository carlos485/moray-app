import type { ReactNode } from 'react';
import type { EnvironmentRecord, VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';

interface VariableScopeSidebarProps {
  environments: EnvironmentRecord[];
  variables: VariableRecord[];
  activeEnvironmentId: string | null;
  customCount: number;
  /** `null` is the collection scope; `undefined` marks none (the effective values view). */
  selected: string | null | undefined;
  onSelect: (environmentId: string | null) => void;
  onOpenPersonal: () => void;
  showingEffective: boolean;
  onToggleEffective: () => void;
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h3 className="px-2.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-wider text-fg-muted uppercase">
      {children}
    </h3>
  );
}

function ScopeButton({
  label,
  count,
  selected = false,
  onClick,
  children,
}: {
  label: string;
  count: number;
  selected?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? 'true' : undefined}
      className={`flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left ${
        selected ? 'bg-sel font-semibold' : 'hover:bg-chip'
      }`}
      onClick={onClick}
    >
      <span className="min-w-0 flex-1 truncate">
        {label} {children}
      </span>
      <span className="font-normal text-fg-muted">{count}</span>
    </button>
  );
}

export function VariableScopeSidebar(props: VariableScopeSidebarProps) {
  const { environments, variables, activeEnvironmentId, selected, onSelect } = props;
  const countOf = (environmentId: string | null) =>
    variables.filter((variable) => variable.environmentId === environmentId).length;
  const copy = es.variables;

  return (
    <nav
      aria-label={copy.groups.environments}
      className="flex w-52 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-sidebar px-2 py-2.5"
    >
      <Heading>{copy.groups.collection}</Heading>
      <ScopeButton
        label={copy.collectionScope}
        count={countOf(null)}
        selected={selected === null}
        onClick={() => onSelect(null)}
      />
      {environments.length > 0 && <Heading>{copy.groups.environments}</Heading>}
      {environments.map((environment) => (
        <ScopeButton
          key={environment.id}
          label={environment.name}
          count={countOf(environment.id)}
          selected={selected === environment.id}
          onClick={() => onSelect(environment.id)}
        >
          {environment.id === activeEnvironmentId && (
            <span className="text-[11px] font-normal text-ok">{copy.active}</span>
          )}
        </ScopeButton>
      ))}
      <Heading>{copy.groups.personal}</Heading>
      <ScopeButton
        label={copy.personalScope}
        count={props.customCount}
        onClick={props.onOpenPersonal}
      />
      <span className="flex-1" />
      <button
        type="button"
        className="mx-0.5 rounded-md border border-dashed border-border-strong px-2.5 py-1.5 text-left hover:bg-chip"
        onClick={props.onToggleEffective}
      >
        {props.showingEffective ? copy.backToList : copy.effectiveValues}
      </button>
    </nav>
  );
}
