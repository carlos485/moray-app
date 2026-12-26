import { es } from '../../i18n/es';

const BUTTON_CLASS = 'rounded border border-border px-2.5 py-[3px] text-fg';

/** The dashed box that stands in for the tree while the collection has no endpoints. */
export function EmptyTree({
  onNewEndpoint,
  onNewFolder,
}: {
  onNewEndpoint: () => void;
  onNewFolder: () => void;
}) {
  return (
    <div className="mx-2.5 my-1.5 flex flex-col items-center gap-2.5 rounded-md border border-dashed border-border-strong px-3 py-4 text-center">
      <span className="leading-[18px] text-fg-muted">{es.sidebar.treeEmpty}</span>
      <div className="flex gap-1.5">
        <button type="button" className={BUTTON_CLASS} onClick={onNewEndpoint}>
          {es.sidebar.emptyEndpoint}
        </button>
        <button type="button" className={BUTTON_CLASS} onClick={onNewFolder}>
          {es.sidebar.emptyFolder}
        </button>
      </div>
    </div>
  );
}
