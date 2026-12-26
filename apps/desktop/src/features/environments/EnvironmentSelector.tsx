import { useEffect, useRef, useState } from 'react';
import type { CollectionColor } from '../../core/collections/collection-color';
import { shortcutLabel } from '../../core/shortcuts/shortcuts';
import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { EnvironmentDot } from './EnvironmentDot';

const NO_ENVIRONMENTS: EnvironmentRecord[] = [];
const ROW_CLASS =
  'flex w-full items-center gap-2 rounded-[5px] px-2 py-1.5 text-left hover:bg-chip';

interface EnvironmentSelectorProps {
  collectionId: string;
  onNewEnvironment: () => void;
  onManageEnvironments: () => void;
}

interface Choice {
  id: string | null;
  name: string;
  detail: string;
  color: CollectionColor | null;
}

function choicesFor(environments: EnvironmentRecord[]): Choice[] {
  return [
    ...environments.map((environment) => ({
      id: environment.id,
      name: environment.name,
      detail: environment.baseUrl ?? es.environments.noneUrl,
      color: environment.color,
    })),
    { id: null, name: es.environments.none, detail: es.environments.noneUrl, color: null },
  ];
}

/** Closes the menu on Escape or when the pointer goes down anywhere outside it. */
function useDismiss(open: boolean, close: () => void) {
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && containerRef.current?.contains(event.target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);
  return containerRef;
}

/** Operates on the active collection; the choice is remembered per collection (SPEC §3.6). */
export function EnvironmentSelector({
  collectionId,
  onNewEnvironment,
  onManageEnvironments,
}: EnvironmentSelectorProps) {
  const { workspace } = useStores();
  const collectionName =
    useCollectionData(
      (state) => state.collections.find((collection) => collection.id === collectionId)?.name,
    ) ?? '';
  const environments =
    useCollectionData((state) => state.contents[collectionId]?.environments) ?? NO_ENVIRONMENTS;
  const activeId = useWorkspace((state) => getActiveEnvironmentId(state.workspace, collectionId));
  const [open, setOpen] = useState(false);
  const containerRef = useDismiss(open, () => setOpen(false));

  const choices = choicesFor(environments);
  const current = choices.find((choice) => choice.id === activeId) ?? choices[choices.length - 1];

  const pick = (choice: Choice) => {
    void workspace.getState().setActiveEnvironment(collectionId, choice.id);
    setOpen(false);
  };
  const runAndClose = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5 text-fg-muted">
      <span aria-hidden="true">{es.environments.label}</span>
      <button
        type="button"
        aria-label={es.environments.selectorLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex min-w-26 items-center gap-1.5 rounded border bg-field px-2 py-[3px] ${
          open ? 'border-accent' : 'border-border'
        } ${current.id === null ? 'text-fg-muted' : 'text-fg'}`}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <EnvironmentDot color={current.color} sizePx={7} />
        <span className="flex-1 text-left">{current.name}</span>
        <span aria-hidden="true" className="text-[9px] text-fg-muted">
          ▼
        </span>
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={es.environments.panelTitle}
          className="animate-pop absolute right-0 top-[calc(100%+8px)] z-30 w-85 rounded-lg border border-border bg-pop p-1.5 text-fg shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
        >
          <div className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
            {es.environments.menuTitle(collectionName)}
          </div>
          {choices.map((choice) => (
            <button
              key={choice.id ?? 'none'}
              type="button"
              role="option"
              aria-selected={choice === current}
              className={`${ROW_CLASS} ${choice === current ? 'bg-sel' : ''}`}
              onClick={() => pick(choice)}
            >
              <EnvironmentDot color={choice.color} sizePx={8} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{choice.name}</span>
                <span className="truncate font-mono text-[11.5px] text-fg-muted">
                  {choice.detail}
                </span>
              </span>
              <span aria-hidden="true" className="font-semibold text-accent">
                {choice === current ? '✓' : ''}
              </span>
            </button>
          ))}
          {environments.length === 0 && (
            <p className="px-2 pb-1 pt-0.5 text-xs text-fg-muted">{es.environments.menuEmpty}</p>
          )}
          <div className="mx-0.5 my-1.5 h-px bg-border" />
          <button
            type="button"
            className={`${ROW_CLASS} text-accent`}
            onClick={() => runAndClose(onNewEnvironment)}
          >
            {es.environments.newItem}
          </button>
          <button
            type="button"
            className={ROW_CLASS}
            onClick={() => runAndClose(onManageEnvironments)}
          >
            <span className="flex-1">{es.environments.manage}</span>
            <span className="font-mono text-[11px] text-fg-muted">
              {shortcutLabel('environments')}
            </span>
          </button>
          <p className="px-2 pb-0.5 pt-1.5 text-[11.5px] leading-4 text-fg-muted">
            {es.environments.menuNote}
          </p>
        </div>
      )}
    </div>
  );
}
