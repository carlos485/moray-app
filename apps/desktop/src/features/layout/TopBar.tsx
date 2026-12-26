import { es } from '../../i18n/es';
import type { ContextMenuItem } from '../../ui/ContextMenu';
import { Logo } from '../../ui/watercolor/Logo';
import { CollectionTabs } from '../collections/CollectionTabs';
import { EnvironmentSelector } from '../environments/EnvironmentSelector';
import type { NewTab } from '../new-tab/use-new-tab';
import { SyncIndicatorButton } from '../sync/SyncIndicatorButton';
import { UserMenu } from './UserMenu';

interface TopBarProps {
  activeCollectionId: string | null;
  onNewEnvironment: () => void;
  onManageEnvironments: () => void;
  onHome: () => void;
  menuItems: ContextMenuItem[];
  newTab: NewTab;
}

/** Logo, collection tabs, active environment, sync state and the user's menu (SPEC §3.1). */
export function TopBar({
  activeCollectionId,
  onNewEnvironment,
  onManageEnvironments,
  onHome,
  menuItems,
  newTab,
}: TopBarProps) {
  return (
    <header className="flex h-10 shrink-0 items-stretch border-b border-border bg-bar">
      <button
        type="button"
        aria-label={es.home.goHome}
        title={es.home.goHome}
        className="flex w-10 shrink-0 items-center justify-center hover:bg-chip"
        onClick={() => {
          newTab.close();
          onHome();
        }}
      >
        <Logo size={22} label={es.app.name} />
      </button>
      <div className="min-w-0 flex-1">
        <CollectionTabs newTab={newTab} />
      </div>
      <div className="flex items-center gap-3 px-3 text-sm">
        {activeCollectionId && !newTab.isActive && (
          <EnvironmentSelector
            key={activeCollectionId}
            collectionId={activeCollectionId}
            onNewEnvironment={onNewEnvironment}
            onManageEnvironments={onManageEnvironments}
          />
        )}
        <SyncIndicatorButton />
        <UserMenu items={menuItems} />
      </div>
    </header>
  );
}
