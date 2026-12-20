import { es } from '../../i18n/es';
import type { ContextMenuItem } from '../../ui/ContextMenu';
import { Logo } from '../../ui/watercolor/Logo';
import { CollectionTabs } from '../collections/CollectionTabs';
import { EnvironmentSelector } from '../environments/EnvironmentSelector';
import { SyncIndicatorButton } from '../sync/SyncIndicatorButton';
import { UserMenu } from './UserMenu';

interface TopBarProps {
  activeCollectionId: string | null;
  onCreateEnvironment: () => void;
  menuItems: ContextMenuItem[];
}

/** Logo, collection tabs, active environment, sync state and the user's menu (SPEC §3.1). */
export function TopBar({ activeCollectionId, onCreateEnvironment, menuItems }: TopBarProps) {
  return (
    <header className="flex h-10 shrink-0 items-stretch border-b border-border bg-bar">
      <div className="flex w-10 shrink-0 items-center justify-center">
        <Logo size={22} label={es.app.name} />
      </div>
      <div className="min-w-0 flex-1">
        <CollectionTabs />
      </div>
      <div className="flex items-center gap-3 px-3 text-sm">
        {activeCollectionId && (
          <EnvironmentSelector
            key={activeCollectionId}
            collectionId={activeCollectionId}
            onCreateEnvironment={onCreateEnvironment}
          />
        )}
        <SyncIndicatorButton />
        <UserMenu items={menuItems} />
      </div>
    </header>
  );
}
