import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';

interface UnsavedChangesDialogProps {
  message: string;
  endpointNames: string[];
  saveLabel: string;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function UnsavedChangesDialog({
  message,
  endpointNames,
  saveLabel,
  onSave,
  onDiscard,
  onCancel,
}: UnsavedChangesDialogProps) {
  return (
    <Dialog
      title={es.unsaved.title}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel}>{es.common.cancel}</Button>
          <Button variant="danger" onClick={onDiscard}>
            {es.common.discard}
          </Button>
          <Button variant="primary" onClick={onSave}>
            {saveLabel}
          </Button>
        </>
      }
    >
      <p>{message}</p>
      {endpointNames.length > 1 && (
        <ul className="mt-2 list-disc pl-5 text-fg-muted">
          {endpointNames.map((name, index) => (
            <li key={`${name}-${index}`}>{name}</li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
