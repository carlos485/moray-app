import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { TextPromptDialog } from '../../ui/TextPromptDialog';

interface NewFolderDialogProps {
  collectionId: string;
  parentId: string | null;
  onClose: () => void;
}

export function NewFolderDialog({ collectionId, parentId, onClose }: NewFolderDialogProps) {
  const { data } = useStores();
  return (
    <TextPromptDialog
      title={es.sidebar.newFolder}
      label={es.sidebar.newFolderName}
      submitLabel={es.common.create}
      onSubmit={(name) =>
        void data.getState().createFolder(collectionId, parentId, name).then(onClose)
      }
      onClose={onClose}
    />
  );
}
