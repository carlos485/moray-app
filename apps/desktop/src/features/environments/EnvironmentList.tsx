import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { EnvironmentDot } from './EnvironmentDot';

/** `null` selects the collection's own entry. */
export type EnvironmentSelection = string | null;

const ITEM_CLASS = 'flex min-w-0 flex-1 items-center gap-2 rounded px-2.5 py-1.5 text-left';

const itemClass = (selected: boolean) =>
  `${ITEM_CLASS} ${selected ? 'bg-sel font-semibold' : 'hover:bg-chip'}`;

interface EnvironmentListProps {
  environments: EnvironmentRecord[];
  selected: EnvironmentSelection;
  onSelect: (selection: EnvironmentSelection) => void;
  onCreate: () => void;
}

export function EnvironmentList({
  environments,
  selected,
  onSelect,
  onCreate,
}: EnvironmentListProps) {
  const { data } = useStores();
  const copy = es.environments;

  const moveButton = (environment: EnvironmentRecord, step: 1 | -1, disabled: boolean) => (
    <button
      type="button"
      aria-label={`${step === -1 ? copy.moveUp : copy.moveDown}: ${environment.name}`}
      disabled={disabled}
      className="px-1 text-fg-muted hover:text-fg disabled:opacity-30"
      onClick={() => void data.getState().moveEnvironment(environment, step)}
    >
      {step === -1 ? '↑' : '↓'}
    </button>
  );

  return (
    <nav
      aria-label={copy.list}
      className="flex w-48 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-sidebar p-2.5"
    >
      <button
        type="button"
        aria-current={selected === null}
        className={`${itemClass(selected === null)} flex-none`}
        onClick={() => onSelect(null)}
      >
        {copy.collectionEntry}
      </button>
      {environments.map((environment, index) => (
        <div key={environment.id} className="flex items-center">
          <button
            type="button"
            aria-current={selected === environment.id}
            className={itemClass(selected === environment.id)}
            onClick={() => onSelect(environment.id)}
          >
            <EnvironmentDot color={environment.color} sizePx={7} />
            <span className="truncate">{environment.name}</span>
          </button>
          {selected === environment.id && (
            <>
              {moveButton(environment, -1, index === 0)}
              {moveButton(environment, 1, index === environments.length - 1)}
            </>
          )}
        </div>
      ))}
      <button
        type="button"
        className="mt-2 rounded border border-dashed border-border-strong px-2.5 py-1.5 text-left text-fg-muted hover:text-fg"
        onClick={onCreate}
      >
        {copy.add}
      </button>
    </nav>
  );
}
