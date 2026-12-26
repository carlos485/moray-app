import { useEffect } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { CollectionList } from './CollectionList';
import { CreateOptions } from './CreateOptions';
import { CreatePanel } from './CreatePanel';
import type { NewTab } from './use-new-tab';

/** Escape steps back: from a form to the list, from the list to the previous tab. */
function useEscape({ isActive, mode, setMode, close }: NewTab) {
  useEffect(() => {
    if (!isActive) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('[aria-modal="true"]')) return;
      if (mode === 'list') close();
      else setMode('list');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, mode, setMode, close]);
}

/** What a new tab shows: open a collection here, or create one without leaving it. */
export function NewTabView({ newTab }: { newTab: NewTab }) {
  const { workspace } = useStores();
  const { mode, setMode, close, isActive } = newTab;
  const heading = es.newTab.headings[mode];
  useEscape(newTab);

  const open = async (collectionId: string) => {
    await workspace.getState().openCollection(collectionId);
    close();
  };

  return (
    <main
      aria-label={es.newTab.tabName[mode]}
      className={`min-h-0 flex-1 flex-col items-center gap-5.5 overflow-y-auto px-8 pt-9 pb-6 ${
        isActive ? 'flex' : 'hidden'
      }`}
    >
      <div className="text-center">
        <h1 className="mb-1 text-lg font-semibold">{heading.title}</h1>
        <p className="text-fg-muted">{heading.subtitle}</p>
      </div>
      {mode === 'list' ? (
        <div className="grid w-full max-w-245 grid-cols-[minmax(0,1fr)_300px] gap-6">
          <CollectionList onOpen={(collectionId) => void open(collectionId)} />
          <CreateOptions onChoose={setMode} />
        </div>
      ) : (
        <CreatePanel mode={mode} onModeChange={setMode} onDone={close} />
      )}
    </main>
  );
}
