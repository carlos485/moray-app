import { es } from '../../i18n/es';
import { RichText } from '../../ui/RichText';
import { WATERCOLOR_FILTERS, WATERCOLOR_PALETTE } from '../../ui/watercolor/constants';

interface EmptyCollectionViewProps {
  /** Name of the active environment when it has a base URL, to explain the short paths. */
  environmentWithBaseUrl: string | null;
  onNewEndpoint: () => void;
  onPasteCurl: () => void;
  onImport: () => void;
}

const SECONDARY_BUTTON_CLASS = 'rounded-md border border-border px-3.5 py-[7px] text-fg';

/** The collection has no endpoints yet: the first step, with the watercolor wash behind it. */
export function EmptyCollectionView({
  environmentWithBaseUrl,
  onNewEndpoint,
  onPasteCurl,
  onImport,
}: EmptyCollectionViewProps) {
  const palette = WATERCOLOR_PALETTE;
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-5 p-8 text-center">
      <svg width="220" height="130" viewBox="0 0 220 130" aria-hidden="true">
        <g
          filter={`url(#${WATERCOLOR_FILTERS.wash})`}
          className="opacity-[0.38] [[data-theme=dark]_&]:opacity-[0.32]"
        >
          <ellipse cx="110" cy="66" rx="100" ry="54" fill={palette.siena} />
          <ellipse cx="110" cy="68" rx="72" ry="38" fill={palette.ocre} />
          <ellipse cx="110" cy="70" rx="46" ry="23" fill={palette.salvia} />
          <ellipse cx="110" cy="72" rx="20" ry="9" fill={palette.ultramar} />
        </g>
      </svg>
      <div className="max-w-120">
        <h1 className="mb-1.5 text-xl font-semibold">{es.main.empty.title}</h1>
        <p className="leading-5 text-fg-muted">
          <RichText
            text={
              environmentWithBaseUrl
                ? es.main.empty.bodyWithBaseUrl(environmentWithBaseUrl)
                : es.main.empty.body
            }
          />
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          className="rounded-md bg-accent px-3.5 py-[7px] font-semibold text-on-accent"
          onClick={onNewEndpoint}
        >
          {es.main.empty.newEndpoint}
        </button>
        <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={onPasteCurl}>
          {es.main.empty.pasteCurl}
        </button>
        <button type="button" className={SECONDARY_BUTTON_CLASS} onClick={onImport}>
          {es.main.empty.import}
        </button>
      </div>
      <p className="text-xs text-fg-muted">
        <RichText text={es.main.empty.tip} />
      </p>
    </section>
  );
}
