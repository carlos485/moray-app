import { useState } from 'react';
import { es } from '../../i18n/es';
import { useAuth } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { useSyncState } from '../sync/use-sync';

export function SignOutDialog({ onClose }: { onClose: () => void }) {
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
          <p role="alert" className="text-warn">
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
