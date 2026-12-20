import { useState } from 'react';
import { es } from '../../i18n/es';
import { VaultMenuDialog } from './VaultMenuDialog';
import { formatCountdown, useSecondsLeft, useVault } from './use-vault';

/** Status bar lock: shows whether protected values can be revealed and the time left. */
export function VaultStatusButton() {
  const deviceOpen = useVault((state) => state.status.deviceOpen);
  const unlocked = useVault((state) => state.status.unlocked);
  const secondsLeft = useSecondsLeft();
  const [menuOpen, setMenuOpen] = useState(false);
  if (!deviceOpen) return null;

  return (
    <>
      <button
        type="button"
        aria-label={es.vault.status.open}
        className="flex items-center gap-1 hover:text-fg"
        onClick={() => setMenuOpen(true)}
      >
        <span aria-hidden>{unlocked ? '🔓' : '🔒'}</span>
        <span>
          {unlocked
            ? es.vault.status.unlocked(formatCountdown(secondsLeft))
            : es.vault.status.locked}
        </span>
      </button>
      {menuOpen && <VaultMenuDialog onClose={() => setMenuOpen(false)} />}
    </>
  );
}
