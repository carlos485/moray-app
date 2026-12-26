import { useState, type ComponentType } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { AboutSettings } from './AboutSettings';
import { AccountSettings } from './AccountSettings';
import { AppearanceSettings } from './AppearanceSettings';
import { EditorSettings } from './EditorSettings';
import { SETTINGS_PAGES, type SettingsPage, type SettingsPageProps } from './pages';
import { SyncSettings } from './SyncSettings';
import { VaultSettings } from './VaultSettings';

const DIALOG_WIDTH_REM = 62;

const PAGES: Record<SettingsPage, ComponentType<SettingsPageProps>> = {
  account: AccountSettings,
  appearance: AppearanceSettings,
  editor: EditorSettings,
  vault: VaultSettings,
  sync: SyncSettings,
  about: AboutSettings,
};

interface SettingsDialogProps extends SettingsPageProps {
  onClose: () => void;
  initialPage?: SettingsPage;
}

export function SettingsDialog({
  onClose,
  onGoToVariable,
  initialPage = 'appearance',
}: SettingsDialogProps) {
  const { settings: store } = useStores();
  const [page, setPage] = useState(initialPage);
  const Page = PAGES[page];

  return (
    <Dialog
      flush
      widthRem={DIALOG_WIDTH_REM}
      title={es.settings.title}
      onClose={onClose}
      footer={
        <>
          <Button className="mr-auto" onClick={() => void store.getState().reset()}>
            {es.settings.reset}
          </Button>
          <Button variant="primary" onClick={onClose}>
            {es.common.close}
          </Button>
        </>
      }
    >
      <div className="flex h-[40rem] max-h-[65vh]">
        <nav
          aria-label={es.settings.title}
          className="flex w-48 shrink-0 flex-col gap-0.5 border-r border-border bg-sidebar p-2.5"
        >
          {SETTINGS_PAGES.map((item) => (
            <button
              key={item}
              type="button"
              aria-current={item === page ? 'page' : undefined}
              className={`rounded px-2.5 py-1.5 text-left ${
                item === page ? 'bg-sel font-semibold' : 'hover:bg-chip'
              }`}
              onClick={() => setPage(item)}
            >
              {es.settings.pages[item]}
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <Page onGoToVariable={onGoToVariable} />
        </div>
      </div>
    </Dialog>
  );
}
