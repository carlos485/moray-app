import { SHORTCUTS, shortcutKeys, type ShortcutId } from '../../core/shortcuts/shortcuts';
import { es } from '../../i18n/es';

interface HomeNavProps {
  collectionCount: number;
  sharedCount: number;
  sharedSelected: boolean;
  onSelectCollections: () => void;
  onSelectShared: () => void;
  onCustomVariables: () => void;
  onSettings: () => void;
}

const ITEM_CLASS = 'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left';

function keysOf(id: ShortcutId): string {
  const definition = SHORTCUTS.find((candidate) => candidate.id === id);
  return definition ? shortcutKeys(definition) : '';
}

function NavItem({
  label,
  count,
  selected = false,
  onSelect,
}: {
  label: string;
  count?: number;
  selected?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={selected ? 'page' : undefined}
      className={`${ITEM_CLASS} ${selected ? 'bg-sel font-medium' : 'hover:bg-chip'}`}
      onClick={onSelect}
    >
      {label}
      {count !== undefined && <span className="ml-auto font-normal text-fg-muted">{count}</span>}
    </button>
  );
}

function ShortcutHint() {
  return (
    <p className="border-t border-border p-2.5 text-xs leading-[18px] text-fg-muted">
      {es.home.shortcuts} <kbd className="font-mono">{keysOf('openPicker')}</kbd>{' '}
      {es.home.shortcutOpen} · <kbd className="font-mono">{keysOf('newEndpoint')}</kbd>{' '}
      {es.home.shortcutNew}
    </p>
  );
}

/** The sections of the home screen; two of them are views of the list, two open a panel. */
export function HomeNav(props: HomeNavProps) {
  return (
    <nav
      aria-label={es.home.navLabel}
      className="flex w-55 shrink-0 flex-col gap-0.5 border-r border-border bg-sidebar px-2 py-3"
    >
      <NavItem
        label={es.home.collections}
        count={props.collectionCount}
        selected={!props.sharedSelected}
        onSelect={props.onSelectCollections}
      />
      <NavItem
        label={es.home.shared}
        count={props.sharedCount}
        selected={props.sharedSelected}
        onSelect={props.onSelectShared}
      />
      <NavItem label={es.customVariables.open} onSelect={props.onCustomVariables} />
      <NavItem label={es.settings.open} onSelect={props.onSettings} />
      <span className="flex-1" />
      <ShortcutHint />
    </nav>
  );
}
