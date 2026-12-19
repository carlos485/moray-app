import { useState } from 'react';
import { diffRows, formatValue, rowLabel } from '../../core/sync/conflict-diff';
import type { ConflictResolution } from '../../data/sync/engine';
import type { ConflictRecord } from '../../data/sync/conflicts';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { useSyncEngine } from './use-sync';

interface ConflictDialogProps {
  conflict: ConflictRecord;
  onClose: () => void;
}

function fieldLabel(column: string): string {
  return (es.sync.fields as Record<string, string>)[column] ?? column;
}

function DifferencesTable({ conflict }: { conflict: ConflictRecord }) {
  const differences = conflict.serverPayload
    ? diffRows(conflict.table, conflict.localPayload, conflict.serverPayload)
    : [];
  if (differences.length === 0)
    return <p className="text-fg-muted">{es.sync.conflict.noDifferences}</p>;
  return (
    <table className="w-full table-fixed border-collapse text-left">
      <thead className="text-fg-muted">
        <tr>
          <th className="w-1/5 py-1">{es.sync.conflict.field}</th>
          <th className="w-2/5 py-1">{es.sync.conflict.mine}</th>
          <th className="w-2/5 py-1">{es.sync.conflict.server}</th>
        </tr>
      </thead>
      <tbody>
        {differences.map((difference) => (
          <tr key={difference.column} className="border-t border-border align-top">
            <td className="py-1 pr-2">{fieldLabel(difference.column)}</td>
            <td className="whitespace-pre-wrap break-words py-1 pr-2 font-mono text-xs">
              {formatValue(difference.mine)}
            </td>
            <td className="whitespace-pre-wrap break-words py-1 font-mono text-xs">
              {formatValue(difference.theirs)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Shows mine against the server's. When the user must decide it offers the three choices of
 * SPEC §12.4; otherwise it is a read-only look at what was replaced. */
export function ConflictDialog({ conflict, onClose }: ConflictDialogProps) {
  const engine = useSyncEngine();
  const [failed, setFailed] = useState(false);
  const label = rowLabel(conflict.localPayload);
  const deletedOnServer = conflict.reason === 'deleted-on-server';

  const resolve = async (resolution: ConflictResolution) => {
    try {
      await engine?.resolveConflict(conflict.id, resolution);
      onClose();
    } catch (error) {
      console.error('Could not resolve the conflict', error);
      setFailed(true);
    }
  };

  const footer = conflict.resolutionNeeded ? (
    <>
      <Button onClick={onClose}>{es.common.cancel}</Button>
      <Button
        onClick={() =>
          void resolve({ kind: 'save-as-copy', copyName: es.sync.conflict.copyName(label) })
        }
      >
        {es.sync.conflict.saveCopy}
      </Button>
      <Button onClick={() => void resolve({ kind: 'use-server' })}>
        {es.sync.conflict.useServer}
      </Button>
      <Button variant="primary" onClick={() => void resolve({ kind: 'keep-mine' })}>
        {deletedOnServer ? es.sync.conflict.restoreMine : es.sync.conflict.keepMine}
      </Button>
    </>
  ) : (
    <Button onClick={onClose}>{es.common.close}</Button>
  );

  return (
    <Dialog title={es.sync.conflict.title} onClose={onClose} wide footer={footer}>
      <div className="flex flex-col gap-3">
        <p>{es.sync.reasons[conflict.reason](es.sync.kinds[conflict.table], label)}</p>
        {deletedOnServer && <p className="text-fg-muted">{es.sync.conflict.deletedOnServer}</p>}
        {conflict.serverPayload && !deletedOnServer && <DifferencesTable conflict={conflict} />}
        {failed && <p role="alert">{es.sync.conflict.resolveFailed}</p>}
      </div>
    </Dialog>
  );
}
