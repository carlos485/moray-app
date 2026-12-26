import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';

/** Shown under the URL bar while the collection has no environments: URLs are saved in full. */
export function EnvironmentHint({
  collectionId,
  onCreate,
}: {
  collectionId: string;
  onCreate: () => void;
}) {
  const { workspace } = useStores();
  return (
    <div className="flex items-center gap-3 rounded-md border border-dashed border-border-strong px-2.5 py-[7px] text-xs leading-[17px] text-fg-muted">
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="8" cy="8" r="6" />
        <path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12" />
      </svg>
      <span className="flex-1">{es.environments.hint.text}</span>
      <button
        type="button"
        className="shrink-0 rounded border border-accent px-2.5 py-[3px] text-accent"
        onClick={onCreate}
      >
        {es.environments.hint.create}
      </button>
      <button
        type="button"
        aria-label={es.environments.hint.dismiss}
        title={es.environments.hint.dismiss}
        className="shrink-0 text-sm text-fg-muted hover:text-fg"
        onClick={() => void workspace.getState().dismissEnvironmentHint(collectionId)}
      >
        ×
      </button>
    </div>
  );
}
