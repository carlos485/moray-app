import { useState } from 'react';
import { es } from '../../i18n/es';
import { useAuth, useOptionalAuthStore } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { useSyncState } from '../sync/use-sync';

function SignOutDialog({ onClose }: { onClose: () => void }) {
  const signOut = useAuth((state) => state.signOut);
  const [deleteLocalData, setDeleteLocalData] = useState(false);
  const [failed, setFailed] = useState(false);
  const unsynced = useSyncState()?.pendingCount ?? 0;

  const confirm = async () => {
    const result = await signOut({ deleteLocalData });
    setFailed(!result.ok);
  };

  return (
    <Dialog
      title={es.auth.account.signOutTitle}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button variant={deleteLocalData ? 'danger' : 'primary'} onClick={() => void confirm()}>
            {es.auth.account.signOut}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p>{es.auth.account.signOutMessage}</p>
        {unsynced > 0 && (
          <p role="alert" className="text-method-post">
            {es.auth.account.unsyncedWarning(unsynced)}
          </p>
        )}
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={deleteLocalData}
            onChange={(event) => setDeleteLocalData(event.target.checked)}
          />
          {es.auth.account.deleteLocalData}
        </label>
        {deleteLocalData && (
          <p className="text-method-delete">{es.auth.account.deleteLocalDataWarning}</p>
        )}
        {failed && <p role="alert">{es.auth.account.signOutFailed}</p>}
      </div>
    </Dialog>
  );
}

function SignedInAccount() {
  const email = useAuth((state) => state.session?.email ?? '');
  const offline = useAuth((state) => state.phase === 'offline');
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="flex items-center gap-3">
      {offline && (
        <span title={es.auth.account.offlineHint} className="text-method-post">
          {es.auth.account.offline}
        </span>
      )}
      <button
        type="button"
        aria-label={es.auth.account.menu}
        className="hover:text-fg"
        onClick={() => setDialogOpen(true)}
      >
        {email}
      </button>
      {dialogOpen && <SignOutDialog onClose={() => setDialogOpen(false)} />}
    </div>
  );
}

/** Status-bar entry: who is signed in, offline mode and sign out. Hidden without an account. */
export function AccountMenu() {
  return useOptionalAuthStore() ? <SignedInAccount /> : null;
}
