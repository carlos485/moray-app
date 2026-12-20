import { useState, type MouseEvent } from 'react';
import { es } from '../../i18n/es';
import { useAuth, useOptionalAuthStore } from '../../state/auth-context';
import { ContextMenu, type ContextMenuItem } from '../../ui/ContextMenu';
import { SignOutDialog } from '../auth/SignOutDialog';

const MENU_WIDTH_PX = 176;
const MENU_GAP_PX = 4;
/** Shown on the avatar of a window that runs without an account (tests, previews). */
const LOCAL_INITIAL = '•';

interface MenuAnchor {
  x: number;
  y: number;
}

interface UserMenuViewProps {
  initial: string;
  title: string;
  offline: boolean;
  items: ContextMenuItem[];
  onSignOut: (() => void) | null;
}

function UserMenuView({ initial, title, offline, items, onSignOut }: UserMenuViewProps) {
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);

  const open = (event: MouseEvent<HTMLButtonElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    setAnchor({ x: bounds.right - MENU_WIDTH_PX, y: bounds.bottom + MENU_GAP_PX });
  };

  const choose = (action: () => void) => () => {
    setAnchor(null);
    action();
  };

  const entries: ContextMenuItem[] = [
    ...items.map((item) => ({ ...item, onSelect: choose(item.onSelect) })),
    ...(onSignOut ? [{ label: es.auth.account.signOut, onSelect: choose(onSignOut) }] : []),
  ];

  return (
    <div className="flex items-center gap-3">
      {offline && (
        <span title={es.auth.account.offlineHint} className="text-warn">
          {es.auth.account.offline}
        </span>
      )}
      <button
        type="button"
        aria-label={es.auth.account.menu}
        title={title}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-semibold text-on-accent"
        onClick={open}
      >
        {initial}
      </button>
      {anchor && (
        <ContextMenu x={anchor.x} y={anchor.y} items={entries} onClose={() => setAnchor(null)} />
      )}
    </div>
  );
}

function SignedInUserMenu({ items }: { items: ContextMenuItem[] }) {
  const email = useAuth((state) => state.session?.email ?? '');
  const offline = useAuth((state) => state.phase === 'offline');
  const [signingOut, setSigningOut] = useState(false);

  return (
    <>
      <UserMenuView
        initial={email.charAt(0).toUpperCase() || LOCAL_INITIAL}
        title={email}
        offline={offline}
        items={items}
        onSignOut={() => setSigningOut(true)}
      />
      {signingOut && <SignOutDialog onClose={() => setSigningOut(false)} />}
    </>
  );
}

/** The avatar of the top bar: opens the user's menu (SPEC §3.7, §5.4). */
export function UserMenu({ items }: { items: ContextMenuItem[] }) {
  if (useOptionalAuthStore()) return <SignedInUserMenu items={items} />;
  return (
    <UserMenuView
      initial={LOCAL_INITIAL}
      title={es.app.name}
      offline={false}
      items={items}
      onSignOut={null}
    />
  );
}
