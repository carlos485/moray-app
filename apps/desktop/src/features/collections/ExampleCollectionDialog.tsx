import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { ExampleCollectionForm } from './ExampleCollectionForm';

export function ExampleCollectionDialog({ onClose }: { onClose: () => void }) {
  return (
    <ExampleCollectionForm submitLabel={es.exampleCollection.submit} onCreated={onClose}>
      {({ body, submit }) => (
        <Dialog
          title={es.exampleCollection.title}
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
    </ExampleCollectionForm>
  );
}
