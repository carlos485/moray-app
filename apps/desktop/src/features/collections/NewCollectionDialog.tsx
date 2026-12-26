import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { NewCollectionForm } from './NewCollectionForm';

export function NewCollectionDialog({ onClose }: { onClose: () => void }) {
  return (
    <NewCollectionForm submitLabel={es.newCollection.submit} onCreated={onClose}>
      {({ body, submit }) => (
        <Dialog
          title={es.newCollection.title}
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
    </NewCollectionForm>
  );
}
