import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { ImportForm, type Outcome } from './ImportForm';
import { ImportOutcomeSummary } from './ImportOutcomeSummary';
import type { ImportSource } from './parse-source';

interface ImportDialogProps {
  onClose: () => void;
  /** The source tab to start on; defaults to a Postman collection. */
  initialSource?: ImportSource;
}

export function ImportDialog({ onClose, initialSource }: ImportDialogProps) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  if (outcome) {
    return (
      <Dialog
        title={es.importer.done}
        onClose={onClose}
        footer={<Button onClick={onClose}>{es.common.close}</Button>}
      >
        <ImportOutcomeSummary outcome={outcome} />
      </Dialog>
    );
  }

  return (
    <ImportForm initialSource={initialSource} onImported={setOutcome}>
      {({ body, submit }) => (
        <Dialog
          title={es.importer.title}
          widthRem={42.5}
          onClose={onClose}
          footer={
            <>
              <Button onClick={onClose}>{es.common.cancel}</Button>
              {submit}
            </>
          }
        >
          {body}
        </Dialog>
      )}
    </ImportForm>
  );
}
