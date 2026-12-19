import { useState } from 'react';
import { rowLabel } from '../../core/sync/conflict-diff';
import type { ConflictRecord } from '../../data/sync/conflicts';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { ConflictDialog } from './ConflictDialog';
import { useConflicts, useSyncEngine } from './use-sync';

const MAX_VISIBLE_NOTICES = 2;

/** Toasts for what sync already decided (the server won, a change was rejected), with a way to
 * see the local version that was replaced (SPEC §12.4). */
export function SyncNotices() {
  const engine = useSyncEngine();
  const { conflicts, reload } = useConflicts();
  const [viewing, setViewing] = useState<ConflictRecord | null>(null);
  const notices = conflicts
    .filter((conflict) => !conflict.resolutionNeeded)
    .slice(0, MAX_VISIBLE_NOTICES);
  if (!engine) return null;

  const dismiss = async (conflict: ConflictRecord) => {
    await engine.dismissNotice(conflict.id);
    reload();
  };

  return (
    <>
      <div aria-live="polite" className="fixed bottom-8 right-3 z-40 flex w-96 flex-col gap-2">
        {notices.map((notice) => (
          <div
            key={notice.id}
            role="status"
            className="flex flex-col gap-2 rounded-md border border-border bg-bar p-3 text-sm text-fg shadow-lg"
          >
            <p>
              {es.sync.reasons[notice.reason](
                es.sync.kinds[notice.table],
                rowLabel(notice.localPayload),
              )}
            </p>
            <div className="flex justify-end gap-2">
              <Button onClick={() => setViewing(notice)}>{es.sync.viewMine}</Button>
              <Button onClick={() => void dismiss(notice)}>{es.sync.dismiss}</Button>
            </div>
          </div>
        ))}
      </div>
      {viewing && <ConflictDialog conflict={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
